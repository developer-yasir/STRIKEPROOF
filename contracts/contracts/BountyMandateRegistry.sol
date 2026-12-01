// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title BountyMandateRegistry
 * @notice Enforces programmable HSP bounty guardrails, owner emergency kill-switch,
 *         and immutable keccak256 execution memory hashes on HSK Chain.
 */
contract BountyMandateRegistry {
    enum Severity {
        NONE,
        LOW,
        MEDIUM,
        HIGH,
        CRITICAL
    }

    struct Mandate {
        address owner;
        address targetContract;
        uint256 maxPerBountyUsd6; // 6-decimal USD cap per single verified exploit
        uint256 dailyCapUsd6; // Rolling 24h USD cap
        uint256 totalSpentUsd6;
        uint256 windowSpentUsd6;
        uint256 windowStart;
        uint256 expiresAt;
        bool active;
        bool emergencyFrozen;
        bool restrictHunters;
    }

    struct ProofAttestation {
        bytes32 mandateId;
        address hunter;
        bytes32 pocHash; // keccak256 of encrypted/raw PoC code
        bytes32 traceHash; // keccak256 of deterministic fork execution trace
        Severity severity;
        uint256 approvedPayoutUsd6;
        uint256 drainedInForkUsd6;
        uint256 timestamp;
        bool settled;
        string hspFlowId;
        string hspTxSignature;
    }

    address public immutable verifierOperator;
    uint256 public proofCounter;

    mapping(bytes32 => Mandate) public mandates;
    mapping(bytes32 => mapping(address => bool)) public allowedHunters;
    mapping(uint256 => ProofAttestation) public attestations;
    mapping(bytes32 => bool) public usedPocHashes;

    event MandateRegistered(
        bytes32 indexed mandateId,
        address indexed owner,
        address indexed targetContract,
        uint256 maxPerBountyUsd6,
        uint256 dailyCapUsd6,
        uint256 expiresAt
    );

    event HunterAllowlisted(bytes32 indexed mandateId, address indexed hunter, bool allowed);
    event KillSwitchTriggered(bytes32 indexed mandateId, address indexed triggeredBy, uint256 timestamp);
    event MandateUnfrozen(bytes32 indexed mandateId, address indexed unfrozenBy, uint256 timestamp);

    event ProofVerifiedAndAuthorized(
        uint256 indexed attestationId,
        bytes32 indexed mandateId,
        address indexed hunter,
        bytes32 pocHash,
        bytes32 traceHash,
        Severity severity,
        uint256 approvedPayoutUsd6,
        uint256 drainedInForkUsd6
    );

    event SettlementAnchored(
        uint256 indexed attestationId,
        bytes32 indexed mandateId,
        string hspFlowId,
        string hspTxSignature
    );

    error OnlyMandateOwner();
    error OnlyVerifierOperator();
    error MandateNotActive();
    error MandateEmergencyFrozen();
    error MandateExpired();
    error HunterNotAllowlisted();
    error DuplicatePocHash();
    error ExceedsPerBountyCap(uint256 requested, uint256 maxAllowed);
    error ExceedsDailySpendCap(uint256 projected, uint256 dailyCap);
    error InvalidZeroProof();
    error AlreadySettled();

    constructor(address _verifierOperator) {
        require(_verifierOperator != address(0), "zero verifier");
        verifierOperator = _verifierOperator;
    }

    function registerMandate(
        bytes32 mandateId,
        address targetContract,
        uint256 maxPerBountyUsd6,
        uint256 dailyCapUsd6,
        uint256 durationSeconds,
        bool restrictHunters
    ) external {
        require(mandates[mandateId].owner == address(0), "mandate exists");
        require(targetContract != address(0), "zero target");
        require(maxPerBountyUsd6 > 0 && dailyCapUsd6 >= maxPerBountyUsd6, "invalid caps");

        uint256 expiresAt = block.timestamp + durationSeconds;
        mandates[mandateId] = Mandate({
            owner: msg.sender,
            targetContract: targetContract,
            maxPerBountyUsd6: maxPerBountyUsd6,
            dailyCapUsd6: dailyCapUsd6,
            totalSpentUsd6: 0,
            windowSpentUsd6: 0,
            windowStart: block.timestamp,
            expiresAt: expiresAt,
            active: true,
            emergencyFrozen: false,
            restrictHunters: restrictHunters
        });

        emit MandateRegistered(
            mandateId,
            msg.sender,
            targetContract,
            maxPerBountyUsd6,
            dailyCapUsd6,
            expiresAt
        );
    }

    function setHunterAllowed(bytes32 mandateId, address hunter, bool allowed) external {
        if (mandates[mandateId].owner != msg.sender) revert OnlyMandateOwner();
        allowedHunters[mandateId][hunter] = allowed;
        emit HunterAllowlisted(mandateId, hunter, allowed);
    }

    function triggerKillSwitch(bytes32 mandateId) external {
        if (mandates[mandateId].owner != msg.sender) revert OnlyMandateOwner();
        mandates[mandateId].emergencyFrozen = true;
        mandates[mandateId].active = false;
        emit KillSwitchTriggered(mandateId, msg.sender, block.timestamp);
    }

    function unfreezeMandate(bytes32 mandateId) external {
        if (mandates[mandateId].owner != msg.sender) revert OnlyMandateOwner();
        mandates[mandateId].emergencyFrozen = false;
        mandates[mandateId].active = true;
        emit MandateUnfrozen(mandateId, msg.sender, block.timestamp);
    }

    /**
     * @notice Called by the deterministic fork verifier ONLY after an exploit test passes.
     *         Enforces all spend guardrails and kill-switch invariants before HSP settlement.
     */
    function recordProofAndAuthorize(
        bytes32 mandateId,
        address hunter,
        bytes32 pocHash,
        bytes32 traceHash,
        Severity severity,
        uint256 requestedPayoutUsd6,
        uint256 drainedInForkUsd6
    ) external returns (uint256 attestationId) {
        if (msg.sender != verifierOperator) revert OnlyVerifierOperator();

        Mandate storage m = mandates[mandateId];
        if (m.emergencyFrozen) revert MandateEmergencyFrozen();
        if (!m.active) revert MandateNotActive();
        if (block.timestamp > m.expiresAt) revert MandateExpired();
        if (m.restrictHunters && !allowedHunters[mandateId][hunter]) revert HunterNotAllowlisted();
        if (pocHash == bytes32(0) || traceHash == bytes32(0) || drainedInForkUsd6 == 0) {
            revert InvalidZeroProof();
        }
        if (usedPocHashes[pocHash]) revert DuplicatePocHash();
        if (requestedPayoutUsd6 > m.maxPerBountyUsd6) {
            revert ExceedsPerBountyCap(requestedPayoutUsd6, m.maxPerBountyUsd6);
        }

        // Rolling 24-hour window reset
        if (block.timestamp >= m.windowStart + 1 days) {
            m.windowStart = block.timestamp;
            m.windowSpentUsd6 = 0;
        }

        uint256 projectedDaily = m.windowSpentUsd6 + requestedPayoutUsd6;
        if (projectedDaily > m.dailyCapUsd6) {
            revert ExceedsDailySpendCap(projectedDaily, m.dailyCapUsd6);
        }

        m.windowSpentUsd6 = projectedDaily;
        m.totalSpentUsd6 += requestedPayoutUsd6;
        usedPocHashes[pocHash] = true;

        attestationId = ++proofCounter;
        attestations[attestationId] = ProofAttestation({
            mandateId: mandateId,
            hunter: hunter,
            pocHash: pocHash,
            traceHash: traceHash,
            severity: severity,
            approvedPayoutUsd6: requestedPayoutUsd6,
            drainedInForkUsd6: drainedInForkUsd6,
            timestamp: block.timestamp,
            settled: false,
            hspFlowId: "",
            hspTxSignature: ""
        });

        emit ProofVerifiedAndAuthorized(
            attestationId,
            mandateId,
            hunter,
            pocHash,
            traceHash,
            severity,
            requestedPayoutUsd6,
            drainedInForkUsd6
        );
    }

    function markSettled(
        uint256 attestationId,
        string calldata hspFlowId,
        string calldata hspTxSignature
    ) external {
        if (msg.sender != verifierOperator) revert OnlyVerifierOperator();
        ProofAttestation storage att = attestations[attestationId];
        if (att.settled) revert AlreadySettled();

        att.settled = true;
        att.hspFlowId = hspFlowId;
        att.hspTxSignature = hspTxSignature;

        emit SettlementAnchored(attestationId, att.mandateId, hspFlowId, hspTxSignature);
    }
}
