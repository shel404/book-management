## Project setup

```bash
$ pnpm install
```

## Compile and run the project

```bash
# development
$ pnpm run start

# watch mode
$ pnpm run start:dev

# production mode
$ pnpm run start:prod
```

## Run tests

```bash
# unit tests
$ pnpm run test

# e2e tests
$ pnpm run test:e2e

# test coverage
$ pnpm run test:cov
```

## Database Choice

SQL is the preferred database type for this project because of it's deterministic structure. Also relationships between authors and books are relational. <br />
SQLite is used here just for simplicity. For production, I'd prefer PostgreSQL for ACID, better concurrency, robust migrations, and cloud support.
<br/>
<br/>

> ⚠️ Swagger `/api` might not work as intended. Please use it only for reference.
