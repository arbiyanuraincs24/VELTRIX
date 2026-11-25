
import requests
from django.conf import settings


def get_coordinates(location):
    if not settings.ORS_API_KEY:
        raise ValueError("OpenRouteService API key is missing.")

    url = "https://api.heigit.org/pelias/v1/search"

    response = requests.get(
        url,
        params={
            "text": location,
            "size": 1
        },
        headers={
            "Authorization": settings.ORS_API_KEY
        },
        timeout=15
    )

    response.raise_for_status()

    data = response.json()
    features = data.get("features", [])

    if not features:
        raise ValueError(f"Location not found: {location}")

    coordinates = features[0]["geometry"]["coordinates"]

    return {
        "longitude": coordinates[0],
        "latitude": coordinates[1],
        "label": features[0]["properties"].get("label", location)
    }
