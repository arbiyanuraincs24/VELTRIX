
from routing.risk_engine import calculate_checkpoint_risk


def analyze_route_risks(checkpoints, load_weight):
    results = []

    for checkpoint in checkpoints:
        weather = checkpoint.get("weather", {})

        if weather.get("status") != "success":
            risk = "Unavailable"
        else:
            wind = weather.get("wind_mph")
            rain = weather.get("rain_inches")
            snow = weather.get("snowfall_inches")

            if wind is None or rain is None or snow is None:
                risk = "Unavailable"
            else:
                risk = calculate_checkpoint_risk(
                    wind,
                    rain,
                    snow,
                    load_weight
                )

        results.append({
            **checkpoint,
            "risk_level": risk
        })

    return results
