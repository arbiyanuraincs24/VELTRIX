
import requests
from datetime import datetime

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
        print(
            f"VELTRIX WEATHER: Requesting forecast for "
            f"{latitude}, {longitude}",
            flush=True
        )

        response = requests.get(
            WEATHER_API_URL,
            params=params,
            timeout=30
        )

        print(
            f"VELTRIX WEATHER: HTTP status {response.status_code}",
            flush=True
        )

        response.raise_for_status()

        data = response.json()
        hourly = data.get("hourly")

        if not hourly:
            print(
                f"VELTRIX WEATHER: Missing hourly data: {data}",
                flush=True
            )

            return {
                "status": "unavailable",
                "message": "Weather forecast data unavailable"
            }

        print(
            f"VELTRIX WEATHER: Forecast received for "
            f"{data.get('timezone')}",
            flush=True
        )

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
        print(
            f"VELTRIX WEATHER API ERROR: {repr(error)}",
            flush=True
        )

        if error.response is not None:
            print(
                f"VELTRIX WEATHER RESPONSE: "
                f"{error.response.text[:1000]}",
                flush=True
            )

        return {
            "status": "unavailable",
            "message": str(error)
        }

    except (ValueError, KeyError) as error:
        print(
            f"VELTRIX WEATHER DATA ERROR: {repr(error)}",
            flush=True
        )

        return {
            "status": "unavailable",
            "message": str(error)
        }


def get_weather_at_eta(weather_data, eta):
    if weather_data.get("status") != "success":
        return {
            "status": "unavailable",
            "message": weather_data.get(
                "message",
                "Weather data is unavailable"
            )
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

    try:
        forecast_times = [
            datetime.fromisoformat(time)
            for time in times
        ]

        # Open-Meteo returns local forecast timestamps.
        # Compare them using the same timezone representation.
        if eta.tzinfo is not None:
            eta = eta.replace(tzinfo=None)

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
            print(
                f"VELTRIX WEATHER: No matching forecast. "
                f"ETA={eta}, closest="
                f"{forecast_times[closest_index]}, "
                f"difference={difference} seconds",
                flush=True
            )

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

        return {
            "status": "success",
            "forecast_time": forecast_times[closest_index].isoformat(),
            "forecast_index": closest_index,
            "wind_mph": wind,
            "rain_inches": rain,
            "snowfall_inches": (
                round(snow / 2.54, 4)
                if snow is not None else None
            )
        }

    except (ValueError, TypeError, IndexError) as error:
        print(
            f"VELTRIX WEATHER ETA ERROR: {repr(error)}",
            flush=True
        )

        return {
            "status": "unavailable",
            "message": str(error)
        }
