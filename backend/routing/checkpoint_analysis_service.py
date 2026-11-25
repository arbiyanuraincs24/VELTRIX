from routing.eta_service import calculate_checkpoint_etas
from routing.weather_service import (
    get_weather_forecast,
    get_weather_at_eta
)


def analyze_checkpoints(
    checkpoints,
    departure_time,
    total_duration_minutes
):
    eta_checkpoints = calculate_checkpoint_etas(
        checkpoints,
        departure_time,
        total_duration_minutes
    )

    results = []

    for checkpoint in eta_checkpoints:

        latitude = checkpoint["latitude"]
        longitude = checkpoint["longitude"]
        eta = checkpoint["eta"]

        weather_data = get_weather_forecast(
            latitude,
            longitude
        )

        weather = get_weather_at_eta(
            weather_data,
            eta
        )

        hourly_forecast = None

        if weather_data.get("status") == "success":
            hourly_forecast = weather_data.get("hourly")

        results.append({
            **checkpoint,
            "weather": weather,
            "hourly_forecast": hourly_forecast
        })

    return results