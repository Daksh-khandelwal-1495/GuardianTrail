// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title DigitalTouristID
 * @dev Smart contract for issuing and managing blockchain-based digital tourist IDs
 * @author GuardianTrail Team
 */
contract DigitalTouristID {
    
    struct TouristID {
        address tourist;
        string fullName;
        string kycDocumentHash; // Hash of KYC document for privacy
        string kycDocumentType; // "aadhaar", "passport", "voter_id"
        uint256 issueTimestamp;
        uint256 expiryTimestamp;
        bool isActive;
        address issuingAuthority;
        string emergencyContactHash; // Encrypted emergency contact info
    }
    
    struct Authority {
        address authorityAddress;
        string name;
        string organizationType; // "police", "tourism_dept", "airport", "hotel"
        bool isAuthorized;
        uint256 registeredAt;
    }
    
    // Events
    event TouristIDIssued(
        uint256 indexed tokenId,
        address indexed tourist,
        address indexed issuingAuthority,
        uint256 expiryTimestamp
    );
    
    event TouristIDRevoked(
        uint256 indexed tokenId,
        address indexed revokedBy,
        uint256 revokedAt
    );
    
    event AuthorityRegistered(
        address indexed authority,
        string name,
        string organizationType
    );
    
    event EmergencyContactUpdated(
        uint256 indexed tokenId,
        string newEmergencyContactHash
    );
    
    // State variables
    mapping(uint256 => TouristID) public touristIDs;
    mapping(address => Authority) public authorities;
    mapping(address => uint256[]) public touristTokens; // Tourist address to their token IDs
    mapping(string => uint256) public documentHashToTokenId; // Prevent duplicate KYC documents
    
    uint256 private nextTokenId = 1;
    address public admin;
    uint256 public constant MAX_VALIDITY_PERIOD = 365 days; // Maximum 1 year validity
    
    // Modifiers
    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can perform this action");
        _;
    }
    
    modifier onlyAuthorizedAuthority() {
        require(authorities[msg.sender].isAuthorized, "Not an authorized authority");
        _;
    }
    
    modifier validTourist(address _tourist) {
        require(_tourist != address(0), "Invalid tourist address");
        _;
    }
    
    modifier validTokenId(uint256 _tokenId) {
        require(_tokenId > 0 && _tokenId < nextTokenId, "Invalid token ID");
        _;
    }
    
    constructor() {
        admin = msg.sender;
    }
    
    /**
     * @dev Register a new issuing authority
     * @param _authority Address of the authority
     * @param _name Name of the authority
     * @param _organizationType Type of organization
     */
    function registerAuthority(
        address _authority,
        string memory _name,
        string memory _organizationType
    ) external onlyAdmin {
        require(_authority != address(0), "Invalid authority address");
        require(!authorities[_authority].isAuthorized, "Authority already registered");
        
        authorities[_authority] = Authority({
            authorityAddress: _authority,
            name: _name,
            organizationType: _organizationType,
            isAuthorized: true,
            registeredAt: block.timestamp
        });
        
        emit AuthorityRegistered(_authority, _name, _organizationType);
    }
    
    /**
     * @dev Issue a new digital tourist ID
     * @param _tourist Address of the tourist
     * @param _fullName Full name of the tourist
     * @param _kycDocumentHash Hash of KYC document
     * @param _kycDocumentType Type of KYC document
     * @param _validityDays Number of days the ID should be valid
     * @param _emergencyContactHash Encrypted emergency contact information
     */
    function issueTouristID(
        address _tourist,
        string memory _fullName,
        string memory _kycDocumentHash,
        string memory _kycDocumentType,
        uint256 _validityDays,
        string memory _emergencyContactHash
    ) external onlyAuthorizedAuthority validTourist(_tourist) returns (uint256) {
        require(_validityDays > 0 && _validityDays <= 365, "Invalid validity period");
        require(bytes(_fullName).length > 0, "Full name cannot be empty");
        require(bytes(_kycDocumentHash).length > 0, "KYC document hash cannot be empty");
        require(documentHashToTokenId[_kycDocumentHash] == 0, "KYC document already used");
        
        uint256 tokenId = nextTokenId++;
        uint256 expiryTimestamp = block.timestamp + (_validityDays * 1 days);
        
        touristIDs[tokenId] = TouristID({
            tourist: _tourist,
            fullName: _fullName,
            kycDocumentHash: _kycDocumentHash,
            kycDocumentType: _kycDocumentType,
            issueTimestamp: block.timestamp,
            expiryTimestamp: expiryTimestamp,
            isActive: true,
            issuingAuthority: msg.sender,
            emergencyContactHash: _emergencyContactHash
        });
        
        touristTokens[_tourist].push(tokenId);
        documentHashToTokenId[_kycDocumentHash] = tokenId;
        
        emit TouristIDIssued(tokenId, _tourist, msg.sender, expiryTimestamp);
        
        return tokenId;
    }
    
    /**
     * @dev Verify if a tourist ID is valid
     * @param _tokenId Token ID to verify
     * @return isValid Whether the ID is valid
     * @return isExpired Whether the ID has expired
     * @return tourist Address of the tourist
     */
    function verifyTouristID(uint256 _tokenId) external view validTokenId(_tokenId) 
        returns (bool isValid, bool isExpired, address tourist) {
        TouristID memory id = touristIDs[_tokenId];
        
        isExpired = block.timestamp > id.expiryTimestamp;
        isValid = id.isActive && !isExpired;
        tourist = id.tourist;
        
        return (isValid, isExpired, tourist);
    }
    
    /**
     * @dev Get tourist ID details (public information only)
     * @param _tokenId Token ID
     * @return Tourist ID struct with public information
     */
    function getTouristID(uint256 _tokenId) external view validTokenId(_tokenId) 
        returns (
            address tourist,
            string memory fullName,
            string memory kycDocumentType,
            uint256 issueTimestamp,
            uint256 expiryTimestamp,
            bool isActive,
            address issuingAuthority
        ) {
        TouristID memory id = touristIDs[_tokenId];
        
        return (
            id.tourist,
            id.fullName,
            id.kycDocumentType,
            id.issueTimestamp,
            id.expiryTimestamp,
            id.isActive,
            id.issuingAuthority
        );
    }
    
    /**
     * @dev Get all token IDs owned by a tourist
     * @param _tourist Tourist address
     * @return Array of token IDs
     */
    function getTouristTokens(address _tourist) external view returns (uint256[] memory) {
        return touristTokens[_tourist];
    }
    
    /**
     * @dev Revoke a tourist ID (emergency use)
     * @param _tokenId Token ID to revoke
     */
    function revokeTouristID(uint256 _tokenId) external validTokenId(_tokenId) {
        TouristID storage id = touristIDs[_tokenId];
        
        // Allow tourist themselves, issuing authority, or admin to revoke
        require(
            msg.sender == id.tourist || 
            msg.sender == id.issuingAuthority || 
            msg.sender == admin,
            "Not authorized to revoke this ID"
        );
        
        require(id.isActive, "ID already revoked");
        
        id.isActive = false;
        
        emit TouristIDRevoked(_tokenId, msg.sender, block.timestamp);
    }
    
    /**
     * @dev Update emergency contact information
     * @param _tokenId Token ID
     * @param _newEmergencyContactHash New encrypted emergency contact hash
     */
    function updateEmergencyContact(uint256 _tokenId, string memory _newEmergencyContactHash) 
        external validTokenId(_tokenId) {
        TouristID storage id = touristIDs[_tokenId];
        
        // Only the tourist themselves can update emergency contact
        require(msg.sender == id.tourist, "Only tourist can update emergency contact");
        require(id.isActive, "ID is not active");
        
        id.emergencyContactHash = _newEmergencyContactHash;
        
        emit EmergencyContactUpdated(_tokenId, _newEmergencyContactHash);
    }
    
    /**
     * @dev Get emergency contact information (only for authorized authorities)
     * @param _tokenId Token ID
     * @return Emergency contact hash
     */
    function getEmergencyContact(uint256 _tokenId) external view validTokenId(_tokenId) 
        returns (string memory) {
        require(
            authorities[msg.sender].isAuthorized || msg.sender == admin,
            "Not authorized to view emergency contacts"
        );
        
        return touristIDs[_tokenId].emergencyContactHash;
    }
    
    /**
     * @dev Revoke authority privileges
     * @param _authority Authority address to revoke
     */
    function revokeAuthority(address _authority) external onlyAdmin {
        require(authorities[_authority].isAuthorized, "Authority not registered");
        
        authorities[_authority].isAuthorized = false;
    }
    
    /**
     * @dev Get total number of issued IDs
     * @return Total count
     */
    function getTotalIssuedIDs() external view returns (uint256) {
        return nextTokenId - 1;
    }
    
    /**
     * @dev Check if address is authorized authority
     * @param _authority Address to check
     * @return Boolean indicating authorization status
     */
    function isAuthorizedAuthority(address _authority) external view returns (bool) {
        return authorities[_authority].isAuthorized;
    }
}