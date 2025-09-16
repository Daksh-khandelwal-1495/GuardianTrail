// Smart Tourist Safety System - Blockchain Service
// Features in this service:
// - Web3 integration with TouristDigitalID smart contract
// - Digital ID issuance and verification
// - Emergency status management on blockchain
// - Activity tracking and validation
// TODO: Add batch operations for multiple IDs
// TODO: Implement IPFS integration for itinerary storage
// TODO: Add gas optimization strategies

const Web3 = require('web3');
const { ethers } = require('ethers');
require('dotenv').config();

class BlockchainService {
  constructor() {
    this.web3 = null;
    this.provider = null;
    this.wallet = null;
    this.contract = null;
    this.contractAddress = process.env.TOURIST_DIGITAL_ID_ADDRESS;
    this.isInitialized = false;
  }

  /**
   * Initialize blockchain connection and contract
   */
  async initialize() {
    try {
      // Initialize Web3 provider
      const rpcUrl = process.env.BLOCKCHAIN_RPC || 'http://localhost:8545';
      this.provider = new ethers.providers.JsonRpcProvider(rpcUrl);
      
      // Initialize wallet
      const privateKey = process.env.PRIVATE_KEY;
      if (!privateKey) {
        throw new Error('Private key not found in environment variables');
      }
      
      this.wallet = new ethers.Wallet(privateKey, this.provider);
      
      // Load contract ABI (you'll need to copy this from artifacts)
      const contractABI = require('../contracts/TouristDigitalID.json').abi;
      
      if (!this.contractAddress) {
        throw new Error('Contract address not found in environment variables');
      }
      
      // Initialize contract
      this.contract = new ethers.Contract(
        this.contractAddress,
        contractABI,
        this.wallet
      );
      
      // Test connection
      const network = await this.provider.getNetwork();
      console.log(`✅ Blockchain service initialized on network: ${network.name} (${network.chainId})`);
      
      this.isInitialized = true;
      return true;
      
    } catch (error) {
      console.error('❌ Failed to initialize blockchain service:', error.message);
      this.isInitialized = false;
      throw error;
    }
  }

  /**
   * Issue a new digital tourist ID on blockchain
   */
  async issueDigitalID(touristData) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      const {
        touristName,
        documentType,
        documentNumber,
        nationality,
        touristWallet,
        validityPeriodDays,
        emergencyContact,
        itineraryHash
      } = touristData;

      // Validate input
      if (!touristName || !documentNumber || !touristWallet) {
        throw new Error('Missing required tourist data');
      }

      // Estimate gas
      const gasEstimate = await this.contract.estimateGas.issueDigitalID(
        touristName,
        documentType || 'passport',
        documentNumber,
        nationality || 'Unknown',
        touristWallet,
        validityPeriodDays || 30,
        emergencyContact || '',
        itineraryHash || ''
      );

      // Execute transaction
      const tx = await this.contract.issueDigitalID(
        touristName,
        documentType || 'passport',
        documentNumber,
        nationality || 'Unknown',
        touristWallet,
        validityPeriodDays || 30,
        emergencyContact || '',
        itineraryHash || '',
        {
          gasLimit: gasEstimate.add(gasEstimate.div(4)), // Add 25% buffer
          gasPrice: ethers.utils.parseUnits('20', 'gwei')
        }
      );

      // Wait for confirmation
      const receipt = await tx.wait();
      
      // Extract token ID from events
      const event = receipt.events?.find(event => event.event === 'IDIssued');
      const tokenId = event?.args?.tokenId?.toString();

      console.log(`✅ Digital ID issued: Token ID ${tokenId}, Tx: ${receipt.transactionHash}`);

      return {
        success: true,
        tokenId: tokenId,
        transactionHash: receipt.transactionHash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString()
      };

    } catch (error) {
      console.error('❌ Failed to issue digital ID:', error.message);
      
      // Handle specific errors
      if (error.reason) {
        throw new Error(`Smart contract error: ${error.reason}`);
      }
      
      throw error;
    }
  }

  /**
   * Verify a digital ID on blockchain
   */
  async verifyDigitalID(tokenId) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      // Call verification function
      const result = await this.contract.verifyDigitalID(tokenId);
      
      return {
        success: true,
        isValid: result.isValid,
        status: result.status,
        expiryDate: new Date(result.expiryDate * 1000),
        tokenId: tokenId
      };

    } catch (error) {
      console.error(`❌ Failed to verify digital ID ${tokenId}:`, error.message);
      
      return {
        success: false,
        isValid: false,
        error: error.message
      };
    }
  }

  /**
   * Get digital ID details from blockchain
   */
  async getDigitalID(tokenId) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      const result = await this.contract.getDigitalID(tokenId);
      
      return {
        success: true,
        data: {
          touristName: result.touristName,
          nationality: result.nationality,
          issueDate: new Date(result.issueDate * 1000),
          expiryDate: new Date(result.expiryDate * 1000),
          status: this._getStatusString(result.status),
          isEmergency: result.isEmergency,
          lastActivity: new Date(result.lastActivity * 1000)
        }
      };

    } catch (error) {
      console.error(`❌ Failed to get digital ID ${tokenId}:`, error.message);
      
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Activate emergency status for a tourist
   */
  async activateEmergency(tokenId, activatorAddress) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      // Estimate gas
      const gasEstimate = await this.contract.estimateGas.activateEmergency(tokenId);

      // Execute transaction
      const tx = await this.contract.activateEmergency(tokenId, {
        gasLimit: gasEstimate.add(gasEstimate.div(4)),
        gasPrice: ethers.utils.parseUnits('25', 'gwei') // Higher gas for emergency
      });

      // Wait for confirmation
      const receipt = await tx.wait();

      console.log(`🚨 Emergency activated for token ${tokenId}: ${receipt.transactionHash}`);

      return {
        success: true,
        transactionHash: receipt.transactionHash,
        blockNumber: receipt.blockNumber
      };

    } catch (error) {
      console.error(`❌ Failed to activate emergency for token ${tokenId}:`, error.message);
      throw error;
    }
  }

  /**
   * Update tourist activity timestamp
   */
  async updateActivity(tokenId) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      const tx = await this.contract.updateActivity(tokenId, {
        gasPrice: ethers.utils.parseUnits('15', 'gwei') // Lower gas for routine updates
      });

      const receipt = await tx.wait();

      return {
        success: true,
        transactionHash: receipt.transactionHash,
        timestamp: new Date()
      };

    } catch (error) {
      console.error(`❌ Failed to update activity for token ${tokenId}:`, error.message);
      // Don't throw for activity updates - they're not critical
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get tourist's active IDs
   */
  async getTouristIDs(touristAddress) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      const tokenIds = await this.contract.getTouristIDs(touristAddress);
      
      return {
        success: true,
        tokenIds: tokenIds.map(id => id.toString())
      };

    } catch (error) {
      console.error(`❌ Failed to get tourist IDs for ${touristAddress}:`, error.message);
      
      return {
        success: false,
        error: error.message,
        tokenIds: []
      };
    }
  }

  /**
   * Check if tourist has emergency status
   */
  async hasEmergencyStatus(touristAddress) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      const result = await this.contract.hasEmergencyStatus(touristAddress);
      
      return {
        success: true,
        hasEmergency: result.hasEmergency,
        emergencyIDs: result.emergencyIDs.map(id => id.toString())
      };

    } catch (error) {
      console.error(`❌ Failed to check emergency status for ${touristAddress}:`, error.message);
      
      return {
        success: false,
        hasEmergency: false,
        emergencyIDs: []
      };
    }
  }

  /**
   * Get contract statistics
   */
  async getContractStats() {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      const totalIDs = await this.contract.getTotalIDs();
      const contractBalance = await this.provider.getBalance(this.contractAddress);
      
      return {
        totalIDs: totalIDs.toString(),
        contractBalance: ethers.utils.formatEther(contractBalance),
        contractAddress: this.contractAddress
      };

    } catch (error) {
      console.error('❌ Failed to get contract stats:', error.message);
      throw error;
    }
  }

  /**
   * Listen to contract events
   */
  setupEventListeners(eventCallbacks = {}) {
    if (!this.isInitialized || !this.contract) {
      console.warn('⚠️ Blockchain service not initialized, cannot setup event listeners');
      return;
    }

    // Listen to ID issued events
    this.contract.on('IDIssued', (tokenId, tourist, documentNumber, expiryDate, event) => {
      console.log(`🆔 New ID issued: ${tokenId.toString()}`);
      if (eventCallbacks.onIDIssued) {
        eventCallbacks.onIDIssued({
          tokenId: tokenId.toString(),
          tourist,
          documentNumber,
          expiryDate: new Date(expiryDate * 1000),
          blockNumber: event.blockNumber
        });
      }
    });

    // Listen to emergency events
    this.contract.on('EmergencyActivated', (tokenId, tourist, timestamp, event) => {
      console.log(`🚨 Emergency activated: ${tokenId.toString()}`);
      if (eventCallbacks.onEmergencyActivated) {
        eventCallbacks.onEmergencyActivated({
          tokenId: tokenId.toString(),
          tourist,
          timestamp: new Date(timestamp * 1000),
          blockNumber: event.blockNumber
        });
      }
    });

    console.log('👂 Blockchain event listeners setup complete');
  }

  /**
   * Convert status number to string
   */
  _getStatusString(statusNumber) {
    const statusMap = {
      0: 'Active',
      1: 'Expired',
      2: 'Suspended',
      3: 'Revoked'
    };
    return statusMap[statusNumber] || 'Unknown';
  }

  /**
   * Get connection status
   */
  isConnected() {
    return this.isInitialized && this.contract !== null;
  }

  /**
   * Get current network info
   */
  async getNetworkInfo() {
    if (!this.provider) {
      return null;
    }

    try {
      const network = await this.provider.getNetwork();
      const blockNumber = await this.provider.getBlockNumber();
      
      return {
        name: network.name,
        chainId: network.chainId,
        blockNumber: blockNumber
      };
    } catch (error) {
      console.error('❌ Failed to get network info:', error.message);
      return null;
    }
  }
}

// Export singleton instance
const blockchainService = new BlockchainService();

module.exports = blockchainService;