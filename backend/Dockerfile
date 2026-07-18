# Use Node.js 20 slim as parent runtime image
FROM node:20-slim

# Set active workspace
WORKDIR /app

# Copy dependency packages
COPY package*.json ./

# Install only production dependencies
RUN npm ci --only=production

# Copy remaining source code
COPY . .

# Expose server listener port
EXPOSE 8080

# Run Express entrypoint
CMD [ "node", "index.js" ]
