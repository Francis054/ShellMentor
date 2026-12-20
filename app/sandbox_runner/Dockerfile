# Python 3.14: the newest release Django 5.2 LTS supports (3.15 is not yet supported by 5.2).
FROM python:3.14-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
COPY requirements.txt /tmp/requirements.txt
RUN pip install -r /tmp/requirements.txt && useradd --uid 1000 --create-home runner
WORKDIR /srv
COPY runner.py adapters.py /srv/
USER runner
EXPOSE 8090
CMD ["python", "runner.py"]
