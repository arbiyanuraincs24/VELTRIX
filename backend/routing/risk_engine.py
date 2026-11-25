
def calculate_wind_risk(wind, load):
    if wind >= 55:
        return "No Travel"

    if wind >= 45:
        if load > 30000:
            return "No Travel"
        return "Severe"

    if wind >= 35:
        if load > 40000:
            return "Severe"
        return "High"

    if wind >= 25:
        return "Moderate"

    return "Low"


def calculate_rain_risk(rain):
    if rain > 1.00:
        return "No Travel"
    elif rain >= 0.50:
        return "Severe"
    elif rain >= 0.25:
        return "High"
    elif rain >= 0.10:
        return "Moderate"
    return "Low"


def calculate_snow_risk(snow):
    if snow > 3.0:
        return "No Travel"
    elif snow >= 2.0:
        return "Severe"
    elif snow >= 1.0:
        return "High"
    elif snow >= 0.5:
        return "Moderate"
    return "Low"


def calculate_checkpoint_risk(wind, rain, snow, load):
    risks = [
        calculate_wind_risk(wind, load),
        calculate_rain_risk(rain),
        calculate_snow_risk(snow)
    ]

    priority = {
        "Low": 1,
        "Moderate": 2,
        "High": 3,
        "Severe": 4,
        "No Travel": 5
    }

    return max(risks, key=lambda risk: priority[risk])
