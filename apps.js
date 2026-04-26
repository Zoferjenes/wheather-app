const weatherCodes = {
    0: "Clear ☀️",
    1: "Mainly Clear 🌤",
    2: "Partly Cloudy ⛅",
    3: "Overcast ☁️",
    45: "Fog 🌫",
    61: "Rain 🌧",
    71: "Snow ❄️",
    95: "Thunderstorm ⛈"
};

const input = document.getElementById("cityInput");
const btn = document.getElementById("searchBtn");
const retryBtn = document.getElementById("retryBtn");

let debounceTimer;

/* EVENTS */
btn.addEventListener("click", searchCity);
retryBtn.addEventListener("click", searchCity);

input.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(searchCity, 500);
});

/* MAIN */
async function searchCity() {
    const city = input.value.trim();

    if (city.length < 2) {
        showError("Enter at least 2 characters");
        return;
    }

    showError("");
    showLoading();

    try {
        const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${city}`);
        if (!geoRes.ok) throw new Error("Geo API error");

        const geoData = await geoRes.json();

        if (!geoData.results || geoData.results.length === 0) {
            showError("City not found");
            return;
        }

        const { latitude, longitude, timezone, name } = geoData.results[0];

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        const weatherRes = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true&hourly=relativehumidity_2m,windspeed_10m&daily=temperature_2m_max,temperature_2m_min,weathercode`,
            { signal: controller.signal }
        );

        clearTimeout(timeoutId);

        if (!weatherRes.ok) throw new Error("Weather API error");

        const data = await weatherRes.json();

        updateUI(data, name);

        /* jQuery AJAX */
        $.getJSON(`https://worldtimeapi.org/api/timezone/${timezone}`)
            .done(function (timeData) {
                document.getElementById("time").innerText =
                    "Time: " + timeData.datetime.slice(11, 16);
            })
            .fail(function () {
                document.getElementById("time").innerText =
                    "Time: " + new Date().toLocaleTimeString();
            })
            .always(function () {
                console.log("Time fetched:", new Date());
            });

    } catch (err) {
        if (err.name === "AbortError") {
            showError("Request timed out");
        } else {
            showError("Error: " + err.message);
        }
    }
}

/* UI */
function updateUI(data, cityName) {
    document.getElementById("city").innerText = cityName;

    document.getElementById("temp").innerText =
        "Temp: " + data.current_weather.temperature + "°C";

    const code = data.current_weather.weathercode;

    document.getElementById("desc").innerText =
        weatherCodes[code] || "Unknown";

    document.getElementById("humidity").innerText =
        "Humidity: " + data.hourly.relativehumidity_2m[0] + "%";

    document.getElementById("wind").innerText =
        "Wind: " + data.hourly.windspeed_10m[0] + " km/h";

    document.querySelectorAll(".skeleton").forEach(el =>
        el.classList.remove("skeleton")
    );

    const forecastDiv = document.getElementById("forecast");
    forecastDiv.innerHTML = "";

    const days = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

    data.daily.temperature_2m_max.forEach((max, i) => {
        const min = data.daily.temperature_2m_min[i];
        const code = data.daily.weathercode[i];

        const div = document.createElement("div");
        div.className = "forecast-card";

        div.innerHTML = `
            <p>${days[(new Date().getDay() + i) % 7]}</p>
            <p>${weatherCodes[code] || "🌍"}</p>
            <p>${max}° / ${min}°</p>
        `;

        forecastDiv.appendChild(div);
    });
}

/* HELPERS */
function showError(msg) {
    document.getElementById("errorMsg").innerText = msg;
    retryBtn.style.display = msg ? "inline-block" : "none";
}

function showLoading() {
    document.querySelectorAll("#city, #temp, #desc, #humidity, #wind, #time")
        .forEach(el => el.classList.add("skeleton"));
}