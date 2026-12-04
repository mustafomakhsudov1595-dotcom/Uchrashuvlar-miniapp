FROM node:22-alpine
WORKDIR /app
COPY . .
RUN node scripts/build-seed.mjs
ENV NODE_ENV=production DATA_DIR=/data PORT=8080 NODE_NO_WARNINGS=1
VOLUME /data
EXPOSE 8080
CMD ["node", "--import", "./server/register.mjs", "server/index.js"]
