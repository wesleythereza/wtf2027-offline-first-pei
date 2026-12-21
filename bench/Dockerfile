FROM node:22.22-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-numpy python3-scipy python3-matplotlib fonts-liberation && rm -rf /var/lib/apt/lists/*
WORKDIR /bancada
COPY . .
# Reexecução completa em runs/<RUN_ID>/ (inclui verificação de reinício, S1–S7, análises e values.json).
# Para preservar os resultados: docker run --rm -v "$PWD/runs:/bancada/runs" bancada
CMD ["./runall.sh"]
