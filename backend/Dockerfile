FROM python:3.12-slim

WORKDIR /app

# uv 설치
RUN pip install uv

# 의존성 설치
COPY pyproject.toml .
RUN uv pip install --system -e .

COPY . .

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "19000"]
