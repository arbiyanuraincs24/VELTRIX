
import requests

WEATHER_API_URL = "https://api.open-meteo.com/v1/forecast"


def get_weather_forecast(latitude, longitude):
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "hourly": [
            "wind_speed_10m",
            "rain",
            "snowfall"
        ],
        "forecast_days": 3,
        "wind_speed_unit": "mph",
        "precipitation_unit": "inch",
        "timezone": "auto"
    }

    try:
        response = requests.get(
            WEATHER_API_URL,
            params=params,
            timeout=15
        )

        response.raise_for_status()

        data = response.json()
        hourly = data.get("hourly")

        if not hourly:
            return {
                "status": "unavailable",
                "message": "Weather forecast data unavailable"
            }

        return {
            "status": "success",
            "latitude": latitude,
            "longitude": longitude,
            "timezone": data.get("timezone"),
            "hourly": {
                "time": hourly.get("time", []),
                "wind_speed": hourly.get("wind_speed_10m", []),
                "rain": hourly.get("rain", []),
                "snowfall": hourly.get("snowfall", [])
            }
        }

    except requests.RequestException as error:
        return {
            "status": "unavailable",
            "message": str(error)
        }

from datetime import datetime


def get_weather_at_eta(weather_data, eta):
    if weather_data.get("status") != "success":
        return {
            "status": "unavailable",
            "message": "Weather data is unavailable"
        }

    if isinstance(eta, str):
        eta = datetime.fromisoformat(eta)

    hourly = weather_data.get("hourly", {})
    times = hourly.get("time", [])

    if not times:
        return {
            "status": "unavailable",
            "message": "No forecast timestamps available"
        }

    forecast_times = [
        datetime.fromisoformat(time)
        for time in times
    ]

    closest_index = min(
        range(len(forecast_times)),
        key=lambda i: abs((forecast_times[i] - eta).total_seconds())
    )

    difference = abs(
        (forecast_times[closest_index] - eta).total_seconds()
    )

    if difference > 3600:
        return {
            "status": "unavailable",
            "message": "No nearby hourly forecast available"
        }

    wind_values = hourly.get("wind_speed", [])
    rain_values = hourly.get("rain", [])
    snow_values = hourly.get("snowfall", [])

    wind = (
        wind_values[closest_index]
        if closest_index < len(wind_values) else None
    )

    rain = (
        rain_values[closest_index]
        if closest_index < len(rain_values) else None
    )

    snow_cm = (
        snow_values[closest_index]
        if closest_index < len(snow_values) else None
    )

    return {
        "status": "success",
        "forecast_time": forecast_times[closest_index].isoformat(),
        "forecast_index": closest_index,
        "wind_mph": wind,
        "rain_inches": rain,
        "snowfall_inches": (
            round(snow_cm / 2.54, 4)
            if snow_cm is not None else None
        )
    }
