# Blockchain Development Environment
FROM node:18-alpine

WORKDIR /app

# Install development dependencies
RUN apk add --no-cache git python3 make g++

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy source code
COPY . .

# Expose port for local blockchain
EXPOSE 8545

# Default command for development
CMD ["npm", "run", "node"]