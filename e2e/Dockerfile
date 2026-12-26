FROM mcr.microsoft.com/playwright:v1.66.1-noble
RUN npm install -g pnpm@10
# pnpm store on the same volume as node_modules (see run.sh) so installs hard-link and nothing lands in the repo
ENV npm_config_store_dir=/app/node_modules/.pnpm-store
WORKDIR /app
