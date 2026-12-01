// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../MockUSDC.sol";

/**
 * @title VulnerableEscrowVault
 * @notice Realistic A2A Settlement Escrow target with an intentional
 *         CEI (Checks-Effects-Interactions) Replay / Missing Nonce Invalidation bug.
 */
contract VulnerableEscrowVault {
    MockUSDC public immutable token;
    address public immutable owner;
    address public strikeProofShield;
    bool public paused;

    mapping(bytes32 => uint256) public escrowBalances;

    event EscrowFunded(bytes32 indexed jobId, uint256 amount);
    event ShieldPaused(address indexed triggeredBy, bytes32 indexed proofHash);

    error EscrowPaused();
    error OnlyShieldOrOwner();

    constructor(address _token, address _strikeProofShield) {
        token = MockUSDC(_token);
        owner = msg.sender;
        strikeProofShield = _strikeProofShield;
    }

    function fundJob(bytes32 jobId, uint256 amount) external {
        if (paused) revert EscrowPaused();
        require(token.transferFrom(msg.sender, address(this), amount), "fund failed");
        escrowBalances[jobId] += amount;
        emit EscrowFunded(jobId, amount);
    }

    /**
     * @notice INTENTIONAL VULNERABILITY: Checks `escrowBalances[jobId] >= amount`
     *         but forgets to decrement `escrowBalances[jobId]` or verify caller signature,
     *         allowing repeated `releaseMilestone` calls until entire contract balance is drained!
     */
    function releaseMilestone(bytes32 jobId, address payee, uint256 amount) external {
        if (paused) revert EscrowPaused();
        require(escrowBalances[jobId] >= amount, "insufficient job escrow");
        // BUG: State balance is never deducted!
        token.transfer(payee, amount);
    }

    function emergencyPauseByProof(bytes32 proofHash) external {
        if (msg.sender != strikeProofShield && msg.sender != owner) {
            revert OnlyShieldOrOwner();
        }
        paused = true;
        emit ShieldPaused(msg.sender, proofHash);
    }
}
