FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv/gm-coffee
RUN groupadd --gid 10001 coffee \
    && useradd --uid 10001 --gid coffee --no-create-home coffee \
    && install -d -o coffee -g coffee /var/lib/gm-coffee/uploads
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
COPY alembic ./alembic
COPY alembic.ini ./
COPY scripts/check_bakong_account.py ./scripts/
USER coffee
EXPOSE 8001
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8001/api/v1/products?currency=USD', timeout=3).close()"
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001", "--proxy-headers", "--no-access-log"]
