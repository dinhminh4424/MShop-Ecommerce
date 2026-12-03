# Hướng dẫn chạy dự án

Thư mục này chứa runbook **từng bước** để chạy dự án trên máy dev.

| File                                                           | Khi nào dùng                                                                 |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [01-chay-full-local-docker.md](./01-chay-full-local-docker.md) | Chạy toàn bộ hệ thống bằng Docker ở máy local — **chế độ duy nhất hiện tại** |

## Bối cảnh hạ tầng

Dự án **không còn phụ thuộc AWS** (EC2/RDS/S3/CloudWatch/Amplify/ECR đã bỏ).
Toàn bộ stack chạy offline bằng `docker-compose.yml`:

```
Trình duyệt ──► http://localhost:3002  (client, Next.js dev trong container)
                http://localhost:3003  (admin,  Next.js dev trong container)
                          │
          /api/proxy/*, /api/auth/*  (route handler phía server của Next)
                          │
                          ▼
        network `ecom`: auth:8003 · product:8000 · order:8001
                        payment:8002 · chat:8004 · social:8005 · email
                          │
        ┌─────────────────┼──────────────────┐
        ▼                 ▼                  ▼
   postgres:5432     mongo:27017        kafka:9092 · redis:6379
```

## Quy ước chung

- Mọi lệnh chạy tại thư mục gốc repo.
- Node `>= 24`, pnpm `11.25.0` (đã ghim bằng `packageManager` trong `package.json`).
- Docker Desktop cấp **≥ 8GB RAM** cho engine (Kafka + 8 container Node).
- Không commit `.env` (đã gitignore) và không dán secret vào tài liệu.
