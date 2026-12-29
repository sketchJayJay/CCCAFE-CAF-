FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data BACKUP_DIR=/backups
COPY public ./public
COPY shared/server.mjs shared/domain.mjs ./shared/
COPY drizzle/*.sql ./drizzle/
COPY coolify/server.mjs coolify/sqlite.mjs coolify/index.html ./coolify/
RUN mkdir -p /data /backups && chown -R node:node /data /backups
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","coolify/server.mjs"]
