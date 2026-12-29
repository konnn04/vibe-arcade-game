# Riikon Arcade Games chạy trên máy chủ internet. Cần đặt biến PASSWORD lúc chạy, đừng ghi vào đây.
FROM node:24-slim AS web
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile && pnpm --filter @arcade/web build

FROM golang:1.26-alpine AS host
WORKDIR /app/host
COPY host/go.mod host/go.sum ./
RUN go mod download
COPY host .
COPY VERSION /VERSION
COPY --from=web /app/host/webdist ./webdist
RUN CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -X main.version=$(cat /VERSION)" -o /arcade . && mkdir /data

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=host /arcade /arcade
COPY --from=host --chown=nonroot:nonroot /data /data
ENV ALLOW_INTERNET=1 PORT=8080
EXPOSE 8080
VOLUME /data
ENTRYPOINT ["/arcade", "--data", "/data", "--no-update-check"]
