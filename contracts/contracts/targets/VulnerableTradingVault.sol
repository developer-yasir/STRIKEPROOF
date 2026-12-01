// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../MockUSDC.sol";

/**
 * @title VulnerableTradingVault
 * @notice Realistic HSKSwap-style AI Trading Vault target for StrikeProof demo.
 * @dev Contains an intentional Unauthenticated Swap Callback / Arbitrary Target Drain
 *      vulnerability (SWC-105 / Missing Access Control on callback handler),
 *      plus a StrikeProof Auto-Shield emergency pause hook.
 */
contract VulnerableTradingVault {
    MockUSDC public immutable asset;
    address public immutable owner;
    address public strikeProofShield;

    bool public paused;
    uint256 public maxSlippageBps = 50; // 0.50%
    mapping(address => uint256) public deposits;

    event Deposited(address indexed user, uint256 amount);
    event ShieldPaused(address indexed triggeredBy, bytes32 indexed proofHash);

    error VaultPaused();
    error OnlyShieldOrOwner();

    constructor(address _asset, address _strikeProofShield) {
        asset = MockUSDC(_asset);
        owner = msg.sender;
        strikeProofShield = _strikeProofShield;
    }

    function deposit(uint256 amount) external {
        if (paused) revert VaultPaused();
        require(asset.transferFrom(msg.sender, address(this), amount), "transfer failed");
        deposits[msg.sender] += amount;
        emit Deposited(msg.sender, amount);
    }

    /**
     * @notice INTENTIONAL VULNERABILITY: Missing `msg.sender == authorizedRouter` check
     *         and zero slippage floor enforcement on external swap settlement callback.
     *         Any attacker can invoke `executeArbitrageCallback` with `recipient = attacker`
     *         and `amountOutMin = 0` to drain vault liquidity in a single tx!
     */
    function executeArbitrageCallback(
        address recipient,
        uint256 amount,
        uint256 /* amountOutMin */
    ) external {
        if (paused) revert VaultPaused();
        require(amount <= asset.balanceOf(address(this)), "exceeds vault liquidity");
        // Missing access control + slippage validation -> Critical Drain!
        asset.transfer(recipient, amount);
    }

    function emergencyPauseByProof(bytes32 proofHash) external {
        if (msg.sender != strikeProofShield && msg.sender != owner) {
            revert OnlyShieldOrOwner();
        }
        paused = true;
        emit ShieldPaused(msg.sender, proofHash);
    }
}
