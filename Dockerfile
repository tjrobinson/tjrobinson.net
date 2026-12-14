FROM node:22-slim AS builder
WORKDIR /usr/src/app
COPY package.json .
COPY package-lock.json* .
RUN npm ci

FROM node:22-slim
WORKDIR /usr/src/app
COPY --from=builder --chown=node:node /usr/src/app/ /usr/src/app/
COPY --chown=node:node . .
# run as the unprivileged user that ships with the node image, not root
USER node
CMD ["npx", "quartz", "build", "--serve"]
