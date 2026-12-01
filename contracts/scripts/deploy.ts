import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log(`Deploying StrikeProof contracts on network=${network.name} (chainId=${network.config.chainId})`);
  console.log(`Deployer address: ${deployer.address}`);

  const MockUSDC = await ethers.getContractFactory("MockUSDC");
  const usdc = await MockUSDC.deploy();
  await usdc.waitForDeployment();
  const usdcAddr = await usdc.getAddress();

  const Registry = await ethers.getContractFactory("BountyMandateRegistry");
  const registry = await Registry.deploy(deployer.address);
  await registry.waitForDeployment();
  const registryAddr = await registry.getAddress();

  const TradingVault = await ethers.getContractFactory("VulnerableTradingVault");
  const tradingVault = await TradingVault.deploy(usdcAddr, deployer.address);
  await tradingVault.waitForDeployment();
  const tradingVaultAddr = await tradingVault.getAddress();

  const EscrowVault = await ethers.getContractFactory("VulnerableEscrowVault");
  const escrowVault = await EscrowVault.deploy(usdcAddr, deployer.address);
  await escrowVault.waitForDeployment();
  const escrowVaultAddr = await escrowVault.getAddress();

  // Seed demo liquidity into vaults
  const seedTrading = ethers.parseUnits("100000", 6);
  const seedEscrow = ethers.parseUnits("50000", 6);
  await (await usdc.mint(deployer.address, seedTrading + seedEscrow)).wait();
  await (await usdc.approve(tradingVaultAddr, seedTrading)).wait();
  await (await tradingVault.deposit(seedTrading)).wait();

  const demoJobId = ethers.keccak256(ethers.toUtf8Bytes("demo-a2a-job-001"));
  await (await usdc.approve(escrowVaultAddr, seedEscrow)).wait();
  await (await escrowVault.fundJob(demoJobId, seedEscrow)).wait();

  // Register default Bounty Mandate for TradingVault ($5 max per bounty on testnet demo, $20 daily cap)
  const mandateId = ethers.keccak256(ethers.toUtf8Bytes("strikeproof-hsk-demo-v1"));
  await (
    await registry.registerMandate(
      mandateId,
      tradingVaultAddr,
      ethers.parseUnits("5", 6),
      ethers.parseUnits("20", 6),
      30 * 24 * 3600,
      false
    )
  ).wait();

  const deployment = {
    network: network.name,
    chainId: network.config.chainId,
    deployer: deployer.address,
    mandateId,
    contracts: {
      MockUSDC: usdcAddr,
      BountyMandateRegistry: registryAddr,
      VulnerableTradingVault: tradingVaultAddr,
      VulnerableEscrowVault: escrowVaultAddr,
    },
    deployedAt: new Date().toISOString(),
  };

  console.log("Deployed:", JSON.stringify(deployment, null, 2));
  const outPath = path.join(__dirname, "..", `deployment-${network.name}.json`);
  fs.writeFileSync(outPath, JSON.stringify(deployment, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
