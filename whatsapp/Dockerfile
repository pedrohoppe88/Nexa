FROM node:20-alpine

WORKDIR /app

# baileys/algumas libs podem depender de git durante o npm install
RUN apk add --no-cache git

COPY package.json /app/package.json
RUN npm install --omit=dev

COPY . /app

EXPOSE 3001

CMD ["npm", "start"]

