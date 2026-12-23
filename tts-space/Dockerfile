FROM node:22-slim

WORKDIR /app

# The Kinyarwanda voice (Meta MMS-TTS, ONNX copy), pinned to one version of the file.
ADD https://huggingface.co/oluwagbotty/mms-tts-kin-onnx/resolve/d2340b1d0397027e57fe28b24bc8d5d0978b746b/model.onnx /app/model.onnx

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server.mjs ./

RUN chmod 644 /app/model.onnx
USER node
ENV PORT=7860 MODEL_PATH=/app/model.onnx
EXPOSE 7860
CMD ["node", "server.mjs"]
