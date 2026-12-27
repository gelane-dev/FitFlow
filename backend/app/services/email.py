"""Envio de e-mail pela API HTTP da Brevo (o plano grátis do Render bloqueia SMTP)."""
import logging

import requests
from fastapi import HTTPException

from ..core import config

URL_BREVO = "https://api.brevo.com/v3/smtp/email"
TEMPO_LIMITE_SEGUNDOS = 10
ERRO_ENVIO = "Não foi possível enviar o e-mail. Tente novamente em instantes"

logger = logging.getLogger(__name__)


def _falha() -> HTTPException:
    return HTTPException(status_code=503, detail=ERRO_ENVIO)


def enviar_codigo(destinatario: str, codigo: str) -> None:
    """O código nunca vai para o log."""
    if not config.BREVO_API_KEY or not config.EMAIL_REMETENTE:
        logger.error("Envio de e-mail sem BREVO_API_KEY ou EMAIL_REMETENTE configurados")
        raise _falha()

    corpo = {
        "sender": {"email": config.EMAIL_REMETENTE, "name": config.EMAIL_REMETENTE_NOME},
        "to": [{"email": destinatario}],
        "subject": "Seu código de confirmação do FitFlow",
        "htmlContent": (
            "<p>Seu código de confirmação é:</p>"
            f"<p style=\"font-size:28px;letter-spacing:4px\"><strong>{codigo}</strong></p>"
            "<p>Ele vale por 15 minutos. Se você não pediu este código, ignore este e-mail.</p>"
        ),
    }
    try:
        resposta = requests.post(
            URL_BREVO, json=corpo, headers={"api-key": config.BREVO_API_KEY}, timeout=TEMPO_LIMITE_SEGUNDOS
        )
    except requests.RequestException as erro:
        logger.error("Falha de rede ao enviar e-mail: %s", type(erro).__name__)
        raise _falha()

    if resposta.status_code >= 300:
        logger.error("A Brevo recusou o envio: status %s", resposta.status_code)
        raise _falha()
