const { ethers } = require("hardhat");

async function main() {
  console.log("🚀 Starting GuardianTrail Smart Contract Deployment...");
  
  // Get the contract factory
  const TouristDigitalID = await ethers.getContractFactory("TouristDigitalID");
  
  console.log("📋 Deploying TouristDigitalID contract...");
  
  // Deploy the contract
  const touristDigitalID = await TouristDigitalID.deploy();
  
  // Wait for deployment to complete
  await touristDigitalID.deployed();
  
  console.log("✅ TouristDigitalID deployed to:", touristDigitalID.address);
  
  // Get deployer info
  const [deployer] = await ethers.getSigners();
  console.log("📝 Deployed by:", deployer.address);
  console.log("💰 Account balance:", ethers.utils.formatEther(await deployer.getBalance()));
  
  // Set up initial authorized issuers (example addresses)
  console.log("🔧 Setting up initial configuration...");
  
  // Add some example authorized issuers (replace with actual addresses)
  const airportAuthority = "0x742d35Cc6635C0532925a3b8D6bC7c9b5F4b32"; // Example
  const hotelAuthority = "0x1234567890123456789012345678901234567890"; // Example
  
  // Note: In production, these should be actual authority addresses
  console.log("📋 Contract deployment completed!");
  console.log("🔗 Contract Address:", touristDigitalID.address);
  console.log("🌐 Network:", (await ethers.provider.getNetwork()).name);
  
  // Save deployment info to file
  const fs = require("fs");
  const deploymentInfo = {
    network: (await ethers.provider.getNetwork()).name,
    contractAddress: touristDigitalID.address,
    deployer: deployer.address,
    deploymentTime: new Date().toISOString(),
    blockNumber: await ethers.provider.getBlockNumber(),
    transactionHash: touristDigitalID.deployTransaction.hash
  };
  
  fs.writeFileSync(
    "./deployment-info.json",
    JSON.stringify(deploymentInfo, null, 2)
  );
  
  console.log("💾 Deployment info saved to deployment-info.json");
  
  // Verify contract if on testnet/mainnet
  const network = await ethers.provider.getNetwork();
  if (network.chainId !== 1337 && network.chainId !== 31337) {
    console.log("⏳ Waiting before verification...");
    await new Promise(resolve => setTimeout(resolve, 30000)); // Wait 30 seconds
    
    try {
      await hre.run("verify:verify", {
        address: touristDigitalID.address,
        constructorArguments: [],
      });
      console.log("✅ Contract verified on block explorer");
    } catch (error) {
      console.log("❌ Verification failed:", error.message);
    }
  }
  
  return touristDigitalID.address;
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });