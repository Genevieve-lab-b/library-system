from django.conf import settings
from django.http import HttpResponse


class SimpleCorsMiddleware:
    """Allows the Next.js site (a different address) to call this API from the browser."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.method == "OPTIONS":  # browser "preflight" check
            response = HttpResponse()
        else:
            response = self.get_response(request)
        response["Access-Control-Allow-Origin"] = settings.FRONTEND_URL
        response["Access-Control-Allow-Headers"] = "Authorization, Content-Type"
        response["Access-Control-Allow-Methods"] = "GET, POST, PATCH, DELETE, OPTIONS"
        return response
