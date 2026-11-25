import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import auth, bookings, builder, menu, orders, recommend, reviews

app = FastAPI(title="K̇iLn")

DEFAULT_CORS_REGEX = (
    r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$"
    r"|^https://([a-z0-9-]+\.)*(trycloudflare\.com|ngrok-free\.app|ngrok-free\.dev|ngrok\.io|loca\.lt|devtunnels\.ms|github\.dev)$"
)

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=os.environ.get("CORS_ORIGIN_REGEX", DEFAULT_CORS_REGEX),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(menu.router)
app.include_router(builder.router)
app.include_router(orders.router)
app.include_router(bookings.router)
app.include_router(recommend.router)
app.include_router(reviews.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}

