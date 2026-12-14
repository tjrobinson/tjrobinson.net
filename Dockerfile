FROM node:22-slim AS builder
WORKDIR /usr/src/app
COPY package.json .
COPY package-lock.json* .
RUN npm ci

FROM node:22-slim
WORKDIR /usr/src/app
# app files stay root-owned and read-only to the runtime user
COPY --from=builder /usr/src/app/ /usr/src/app/
COPY . .
# only the build cache and output dirs need to be writable by the runtime user
RUN mkdir -p .quartz-cache quartz/.quartz-cache public data \
  && chown node:node .quartz-cache quartz/.quartz-cache public data
# run as the unprivileged user that ships with the node image, not root
USER node
CMD ["npx", "quartz", "build", "--serve"]
