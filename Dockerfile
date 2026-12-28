# Static build served by nginx: docker build -t go-typing . && docker run -p 8080:80 go-typing

# 1. Go evaluator → public/wasm/goeval.wasm + wasm_exec.js
FROM golang:1.27-alpine AS wasm
WORKDIR /src
COPY go-eval/ go-eval/
RUN mkdir public && sh go-eval/build.sh

# 2. Web app
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
COPY --from=wasm /src/public/wasm/ public/wasm/
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
