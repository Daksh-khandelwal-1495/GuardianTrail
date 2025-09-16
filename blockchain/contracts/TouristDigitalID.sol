// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

/**
 * @title TouristDigitalID
 * @dev Smart contract for managing blockchain-based digital tourist IDs
 * Features:
 * - Issue time-bound digital IDs with KYC data
 * - Verify ID authenticity and validity
 * - Track tourist journey and emergency contacts
 * - Automatic expiry based on visit duration
 * - Emergency access controls for authorities
 */
contract TouristDigitalID is Ownable, ReentrancyGuard {
    using Counters for Counters.Counter;
    
    Counters.Counter private _tokenIds;
    
    // Digital ID Status
    enum IDStatus {
        Active,
        Expired,
        Suspended,
        Revoked
    }
    
    // Tourist Digital ID Structure
    struct DigitalID {
        uint256 id;
        string touristName;
        string documentType; // "passport" or "aadhaar"
        string documentNumber;
        string nationality;
        address touristWallet;
        uint256 issueDate;
        uint256 expiryDate;
        IDStatus status;
        string emergencyContact;
        string itineraryHash; // IPFS hash of travel itinerary
        bool isEmergency;
        uint256 lastActivity;
    }
    
    // Mappings
    mapping(uint256 => DigitalID) public digitalIDs;
    mapping(address => uint256[]) public touristToIDs;
    mapping(string => uint256) public documentToID;
    mapping(address => bool) public authorizedIssuers;
    mapping(address => bool) public emergencyResponders;
    
    // Events
    event IDIssued(
        uint256 indexed tokenId,
        address indexed tourist,
        string documentNumber,
        uint256 expiryDate
    );
    
    event IDVerified(
        uint256 indexed tokenId,
        address indexed verifier,
        uint256 timestamp
    );
    
    event EmergencyActivated(
        uint256 indexed tokenId,
        address indexed tourist,
        uint256 timestamp
    );
    
    event IDStatusChanged(
        uint256 indexed tokenId,
        IDStatus oldStatus,
        IDStatus newStatus
    );
    
    event ActivityUpdated(
        uint256 indexed tokenId,
        uint256 timestamp
    );
    
    // Modifiers
    modifier onlyAuthorizedIssuer() {
        require(authorizedIssuers[msg.sender] || msg.sender == owner(), 
                "Not authorized to issue IDs");
        _;
    }
    
    modifier onlyEmergencyResponder() {
        require(emergencyResponders[msg.sender] || msg.sender == owner(),
                "Not authorized for emergency operations");
        _;
    }
    
    modifier validID(uint256 tokenId) {
        require(digitalIDs[tokenId].id != 0, "ID does not exist");
        _;
    }
    
    constructor() {
        // Owner is automatically authorized issuer and emergency responder
        authorizedIssuers[msg.sender] = true;
        emergencyResponders[msg.sender] = true;
    }
    
    /**
     * @dev Issue a new digital tourist ID
     */
    function issueDigitalID(
        string memory _touristName,
        string memory _documentType,
        string memory _documentNumber,
        string memory _nationality,
        address _touristWallet,
        uint256 _validityPeriodDays,
        string memory _emergencyContact,
        string memory _itineraryHash
    ) external onlyAuthorizedIssuer nonReentrant returns (uint256) {
        require(bytes(_touristName).length > 0, "Tourist name required");
        require(bytes(_documentNumber).length > 0, "Document number required");
        require(_touristWallet != address(0), "Valid wallet address required");
        require(_validityPeriodDays > 0 && _validityPeriodDays <= 365, 
                "Invalid validity period");
        require(documentToID[_documentNumber] == 0, "Document already registered");
        
        _tokenIds.increment();
        uint256 newTokenId = _tokenIds.current();
        
        uint256 issueDate = block.timestamp;
        uint256 expiryDate = issueDate + (_validityPeriodDays * 1 days);
        
        digitalIDs[newTokenId] = DigitalID({
            id: newTokenId,
            touristName: _touristName,
            documentType: _documentType,
            documentNumber: _documentNumber,
            nationality: _nationality,
            touristWallet: _touristWallet,
            issueDate: issueDate,
            expiryDate: expiryDate,
            status: IDStatus.Active,
            emergencyContact: _emergencyContact,
            itineraryHash: _itineraryHash,
            isEmergency: false,
            lastActivity: issueDate
        });
        
        touristToIDs[_touristWallet].push(newTokenId);
        documentToID[_documentNumber] = newTokenId;
        
        emit IDIssued(newTokenId, _touristWallet, _documentNumber, expiryDate);
        
        return newTokenId;
    }
    
    /**
     * @dev Verify a digital ID's authenticity and validity
     */
    function verifyDigitalID(uint256 tokenId) 
        external 
        validID(tokenId) 
        returns (bool isValid, IDStatus status, uint256 expiryDate) 
    {
        DigitalID storage id = digitalIDs[tokenId];
        
        // Auto-expire if past expiry date
        if (block.timestamp > id.expiryDate && id.status == IDStatus.Active) {
            id.status = IDStatus.Expired;
            emit IDStatusChanged(tokenId, IDStatus.Active, IDStatus.Expired);
        }
        
        bool valid = (id.status == IDStatus.Active);
        
        emit IDVerified(tokenId, msg.sender, block.timestamp);
        
        return (valid, id.status, id.expiryDate);
    }
    
    /**
     * @dev Activate emergency status for a tourist ID
     */
    function activateEmergency(uint256 tokenId) 
        external 
        validID(tokenId) 
    {
        DigitalID storage id = digitalIDs[tokenId];
        require(msg.sender == id.touristWallet || emergencyResponders[msg.sender],
                "Not authorized to activate emergency");
        require(id.status == IDStatus.Active, "ID must be active");
        
        id.isEmergency = true;
        id.lastActivity = block.timestamp;
        
        emit EmergencyActivated(tokenId, id.touristWallet, block.timestamp);
    }
    
    /**
     * @dev Update last activity timestamp
     */
    function updateActivity(uint256 tokenId) external validID(tokenId) {
        DigitalID storage id = digitalIDs[tokenId];
        require(msg.sender == id.touristWallet || emergencyResponders[msg.sender],
                "Not authorized to update activity");
        
        id.lastActivity = block.timestamp;
        emit ActivityUpdated(tokenId, block.timestamp);
    }
    
    /**
     * @dev Get digital ID details (public information only)
     */
    function getDigitalID(uint256 tokenId) 
        external 
        view 
        validID(tokenId) 
        returns (
            string memory touristName,
            string memory nationality,
            uint256 issueDate,
            uint256 expiryDate,
            IDStatus status,
            bool isEmergency,
            uint256 lastActivity
        ) 
    {
        DigitalID memory id = digitalIDs[tokenId];
        return (
            id.touristName,
            id.nationality,
            id.issueDate,
            id.expiryDate,
            id.status,
            id.isEmergency,
            id.lastActivity
        );
    }
    
    /**
     * @dev Get emergency contact (only for authorized responders)
     */
    function getEmergencyContact(uint256 tokenId) 
        external 
        view 
        validID(tokenId) 
        onlyEmergencyResponder 
        returns (string memory) 
    {
        return digitalIDs[tokenId].emergencyContact;
    }
    
    /**
     * @dev Suspend an ID (for authorities)
     */
    function suspendID(uint256 tokenId) 
        external 
        validID(tokenId) 
        onlyEmergencyResponder 
    {
        DigitalID storage id = digitalIDs[tokenId];
        require(id.status == IDStatus.Active, "ID must be active to suspend");
        
        IDStatus oldStatus = id.status;
        id.status = IDStatus.Suspended;
        
        emit IDStatusChanged(tokenId, oldStatus, IDStatus.Suspended);
    }
    
    /**
     * @dev Revoke an ID permanently
     */
    function revokeID(uint256 tokenId) 
        external 
        validID(tokenId) 
        onlyOwner 
    {
        DigitalID storage id = digitalIDs[tokenId];
        IDStatus oldStatus = id.status;
        id.status = IDStatus.Revoked;
        
        emit IDStatusChanged(tokenId, oldStatus, IDStatus.Revoked);
    }
    
    /**
     * @dev Add authorized issuer
     */
    function addAuthorizedIssuer(address issuer) external onlyOwner {
        authorizedIssuers[issuer] = true;
    }
    
    /**
     * @dev Remove authorized issuer
     */
    function removeAuthorizedIssuer(address issuer) external onlyOwner {
        authorizedIssuers[issuer] = false;
    }
    
    /**
     * @dev Add emergency responder
     */
    function addEmergencyResponder(address responder) external onlyOwner {
        emergencyResponders[responder] = true;
    }
    
    /**
     * @dev Remove emergency responder
     */
    function removeEmergencyResponder(address responder) external onlyOwner {
        emergencyResponders[responder] = false;
    }
    
    /**
     * @dev Get tourist's active IDs
     */
    function getTouristIDs(address tourist) 
        external 
        view 
        returns (uint256[] memory) 
    {
        return touristToIDs[tourist];
    }
    
    /**
     * @dev Get total number of issued IDs
     */
    function getTotalIDs() external view returns (uint256) {
        return _tokenIds.current();
    }
    
    /**
     * @dev Check if tourist has emergency status
     */
    function hasEmergencyStatus(address tourist) 
        external 
        view 
        returns (bool hasEmergency, uint256[] memory emergencyIDs) 
    {
        uint256[] memory ids = touristToIDs[tourist];
        uint256[] memory emergencyArray = new uint256[](ids.length);
        uint256 emergencyCount = 0;
        bool foundEmergency = false;
        
        for (uint256 i = 0; i < ids.length; i++) {
            if (digitalIDs[ids[i]].isEmergency && 
                digitalIDs[ids[i]].status == IDStatus.Active) {
                emergencyArray[emergencyCount] = ids[i];
                emergencyCount++;
                foundEmergency = true;
            }
        }
        
        // Resize array to actual count
        uint256[] memory result = new uint256[](emergencyCount);
        for (uint256 j = 0; j < emergencyCount; j++) {
            result[j] = emergencyArray[j];
        }
        
        return (foundEmergency, result);
    }
}