
import os
import requests
from datetime import datetime

WEATHER_API_URL = "https://api.weatherapi.com/v1/forecast.json"


def get_weather_forecast(latitude, longitude):
    api_key = os.getenv("WEATHER_API_KEY")

    if not api_key:
        print("VELTRIX WEATHER ERROR: WEATHER_API_KEY is missing", flush=True)
        return {
            "status": "unavailable",
            "message": "Weather API key is not configured"
        }

    params = {
        "key": api_key,
        "q": f"{latitude},{longitude}",
        "days": 3,
        "aqi": "no",
        "alerts": "no"
    }

    try:
        print(
            f"VELTRIX WEATHER: Requesting forecast for {latitude}, {longitude}",
            flush=True
        )

        response = requests.get(
            WEATHER_API_URL,
            params=params,
            timeout=30
        )

        response.raise_for_status()
        data = response.json()

        forecast_days = data.get("forecast", {}).get("forecastday", [])

        if not forecast_days:
            return {
                "status": "unavailable",
                "message": "No forecast data returned"
            }

        times = []
        wind_values = []
        rain_values = []
        snow_values = []

        for day in forecast_days:
            for hour in day.get("hour", []):
                times.append(hour.get("time"))
                wind_values.append(hour.get("wind_mph"))
                rain_values.append(hour.get("precip_in"))

                snow_cm = hour.get("snow_cm")
                snow_values.append(
                    round(snow_cm / 2.54, 4)
                    if snow_cm is not None else None
                )

        print(
            f"VELTRIX WEATHER: Received {len(times)} hourly forecasts",
            flush=True
        )

        return {
            "status": "success",
            "latitude": latitude,
            "longitude": longitude,
            "timezone": data.get("location", {}).get("tz_id"),
            "hourly": {
                "time": times,
                "wind_speed": wind_values,
                "rain": rain_values,
                "snowfall": snow_values
            }
        }

    except requests.RequestException as error:
        print(
            f"VELTRIX WEATHER API ERROR: {repr(error)}",
            flush=True
        )

        try:
            print(
                f"VELTRIX WEATHER RESPONSE: {response.text[:1000]}",
                flush=True
            )
        except Exception:
            pass

        return {
            "status": "unavailable",
            "message": str(error)
        }


def get_weather_at_eta(weather_data, eta):
    if weather_data.get("status") != "success":
        return {
            "status": "unavailable",
            "message": "Weather data is unavailable"
        }

    if isinstance(eta, str):
        eta = datetime.fromisoformat(eta)

    # Forecast timestamps are local to the checkpoint location.
    if eta.tzinfo is not None:
        eta = eta.replace(tzinfo=None)

    hourly = weather_data.get("hourly", {})
    times = hourly.get("time", [])

    if not times:
        return {
            "status": "unavailable",
            "message": "No forecast timestamps available"
        }

    forecast_times = [
        datetime.strptime(value, "%Y-%m-%d %H:%M")
        for value in times
    ]

    closest_index = min(
        range(len(forecast_times)),
        key=lambda i: abs(
            (forecast_times[i] - eta).total_seconds()
        )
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

    snow = (
        snow_values[closest_index]
        if closest_index < len(snow_values) else None
    )

    if wind is None or rain is None or snow is None:
        return {
            "status": "unavailable",
            "message": "Incomplete weather forecast values"
        }

    return {
        "status": "success",
        "forecast_time": forecast_times[closest_index].isoformat(),
        "forecast_index": closest_index,
        "wind_mph": wind,
        "rain_inches": rain,
        "snowfall_inches": snow
    }
