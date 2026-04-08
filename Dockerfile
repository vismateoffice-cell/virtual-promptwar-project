# Use the official Node.js 18 image as the base
FROM node:18-slim

# Create and set the working directory
WORKDIR /usr/src/app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install production dependencies
RUN npm install --production

# Copy the build artifacts from the dist folder
COPY dist ./dist

# Copy the production server
COPY server.js ./

# Expose the port the app runs on
EXPOSE 8080

# Command to run the application
CMD [ "node", "server.js" ]
