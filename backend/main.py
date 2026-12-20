import sqlite3
from pathlib import Path
from typing import List

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "yilbasi_oyun.db"
CHARACTERS_DIR = BASE_DIR / "characters"
CHARACTERS_DIR.mkdir(parents=True, exist_ok=True)

LABELS = {
    "1_yilbasi_kizi": "Yılbaşı Kızı",
    "2_ren_geyigi": "Ren Geyiği",
    "3_elf": "Elf",
    "4_noel_baba": "Noel Baba",
    "5_olaf": "Olaf",
    "6_kurabiye": "Kurabiye Adam",
}

DEFAULT_CHARACTERS = [
    {"id": "1_yilbasi_kizi", "name": "Yılbaşı Kızı", "emoji": "🧝", "image_url": None},
    {"id": "2_ren_geyigi", "name": "Ren Geyiği", "emoji": "🦌", "image_url": None},
    {"id": "3_elf", "name": "Elf", "emoji": "🧚", "image_url": None},
    {"id": "4_noel_baba", "name": "Noel Baba", "emoji": "🎅", "image_url": None},
    {"id": "5_olaf", "name": "Olaf", "emoji": "⛄", "image_url": None},
    {"id": "6_kurabiye", "name": "Kurabiye Adam", "emoji": "🍪", "image_url": None},
]

app = FastAPI(title="TÜBİT Yılbaşı Oyun API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount(
    "/karakter-dosyalari",
    StaticFiles(directory=str(CHARACTERS_DIR)),
    name="karakter_dosyalari",
)


def init_db() -> None:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS skorlar (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ad TEXT NOT NULL,
                soyad TEXT NOT NULL,
                numara TEXT NOT NULL,
                sure_saniye REAL NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        conn.commit()


@app.on_event("startup")
def on_startup() -> None:
    init_db()


class SkorKayit(BaseModel):
    ad: str = Field(..., min_length=1, max_length=60)
    soyad: str = Field(..., min_length=1, max_length=60)
    numara: str = Field(..., min_length=1, max_length=40)
    sure_saniye: float = Field(..., ge=0)


class SkorCikti(BaseModel):
    id: int
    ad: str
    soyad: str
    numara: str
    sure_saniye: float


@app.get("/")
def saglik_kontrol():
    return {"status": "ok", "mesaj": "Yılbaşı Koşusu API çalışıyor"}


@app.get("/karakterler")
def karakter_listesi():
    files = sorted(
        (
            p
            for p in CHARACTERS_DIR.iterdir()
            if p.is_file() and p.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}
        ),
        key=lambda p: p.name.lower(),
    )
    if not files:
        return DEFAULT_CHARACTERS

    return [
        {
            "id": f.stem,
            "name": LABELS.get(f.stem, f.stem.replace("_", " ").replace("-", " ").title()),
            "emoji": "🎄",
            "image_url": f"http://127.0.0.1:8000/karakter-dosyalari/{f.name}",
        }
        for f in files
    ]


@app.post("/skor-kaydet", response_model=SkorCikti)
def skor_kaydet(payload: SkorKayit):
    init_db()
    ad = payload.ad.strip()
    soyad = payload.soyad.strip()
    numara = payload.numara.strip()
    sure = round(float(payload.sure_saniye), 2)

    with sqlite3.connect(DB_PATH) as conn:
        cur = conn.execute(
            "INSERT INTO skorlar (ad, soyad, numara, sure_saniye) VALUES (?, ?, ?, ?)",
            (ad, soyad, numara, sure),
        )
        conn.commit()
        row_id = cur.lastrowid

    return SkorCikti(id=row_id, ad=ad, soyad=soyad, numara=numara, sure_saniye=sure)


@app.get("/liderlik-tablosu", response_model=List[SkorCikti])
def liderlik_tablosu(limit: int = 10):
    init_db()
    safe_limit = max(1, min(limit, 100))
    with sqlite3.connect(DB_PATH) as conn:
        rows = conn.execute(
            """
            SELECT id, ad, soyad, numara, sure_saniye
            FROM skorlar
            ORDER BY sure_saniye DESC, id ASC
            LIMIT ?
            """,
            (safe_limit,),
        ).fetchall()

    return [
        SkorCikti(id=r[0], ad=r[1], soyad=r[2], numara=r[3], sure_saniye=r[4])
        for r in rows
    ]