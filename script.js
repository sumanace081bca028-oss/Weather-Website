// ================= CONFIG =================
const apiKey = "e8234929b890b24c5c2cd3512effa115";
const apiUrl = "https://api.openweathermap.org/data/2.5/weather?units=metric";
const geoCodeUrl = "https://api.openweathermap.org/geo/1.0/direct";
const forecastApi = "https://api.openweathermap.org/data/2.5/forecast?units=metric";

const cityName = document.querySelector(".searchArea");
const searchButton = document.querySelector(".searchIcon");
const newWeatherIcon = document.querySelector(".weatherIcon");
const searchArea = document.querySelector(".searchArea");
const extraInfo = document.getElementById("extraInfo");

// ================= ICON MAP =================
function setIcon(main, el) {
    if (!el) return;
    const map = {
        Clouds: "cloudy.svg",
        Clear: "clear-day.svg",
        Rain: "rain.svg",
        Drizzle: "drizzle.svg",
        Mist: "mist.svg",
        Snow: "snow.svg",
        Thunderstorm: "thunderstorm.svg",
        Fog: "fog.svg",
        Haze: "haze.svg",
        Smoke: "smoke.svg",
        Tornado: "hurricane.svg"
    };
    el.src = map[main] || "clear-day.svg";
}

// ================= DROPDOWN =================
const dropdown = document.createElement("ul");
dropdown.style.position = "absolute";
dropdown.style.background = "#fff";
dropdown.style.listStyle = "none";
dropdown.style.padding = "5px";
dropdown.style.margin = "0";
dropdown.style.border = "1px solid #ccc";
dropdown.style.borderRadius = "25px";
dropdown.style.width = cityName.offsetWidth + "px";
dropdown.style.maxHeight = "150px";
dropdown.style.overflowY = "auto";
dropdown.style.display = "none";
dropdown.style.zIndex = "1000";
cityName.parentNode.appendChild(dropdown);

let selectedIndex = -1;
let currentSuggestions = [];

// ================= DEBOUNCE INPUT =================
let debounceTimer;
cityName.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(async () => {
        const query = cityName.value.trim();
        selectedIndex = -1;
        if (!query) {
            dropdown.style.display = "none";
            return;
        }
        const url = `${geoCodeUrl}?q=${encodeURIComponent(query)}&limit=5&appid=${apiKey}`;
        try {
            const res = await fetch(url);
            currentSuggestions = await res.json();
            dropdown.innerHTML = "";
            currentSuggestions.forEach((city, index) => {
                const li = document.createElement("li");
                li.textContent = `${city.name}, ${city.country}`;
                li.style.padding = "6px";
                li.style.cursor = "pointer";
                li.onclick = () => selectCity(index);
                dropdown.appendChild(li);
            });
            dropdown.style.display = currentSuggestions.length ? "block" : "none";
        } catch (err) {
            console.error("Error fetching city suggestions:", err);
            dropdown.style.display = "none";
        }
    }, 1000); // 1-second debounce
});

// ================= KEYBOARD NAVIGATION =================
cityName.addEventListener("keydown", (e) => {
    if (dropdown.style.display === "none") return;
    const items = dropdown.querySelectorAll("li");
    if (e.key === "ArrowDown") {
        e.preventDefault();
        selectedIndex = (selectedIndex + 1) % items.length;
    } else if (e.key === "ArrowUp") {
        e.preventDefault();
        selectedIndex = (selectedIndex - 1 + items.length) % items.length;
    } else if (e.key === "Enter") {
        e.preventDefault();
        if (selectedIndex >= 0) {
            selectCity(selectedIndex);
            return;
        }
        searchButton.click(); // fetch if nothing selected
    }
    items.forEach((li, i) => {
        li.style.background = i === selectedIndex ? "#e0e0e0" : "#fff";
    });
});

// Hide dropdown on outside click
document.addEventListener("click", (e) => {
    if (!cityName.contains(e.target) && !dropdown.contains(e.target)) {
        dropdown.style.display = "none";
    }
});

// ================= GEOLOCATION =================
const userCity = document.getElementById("cityName");

window.addEventListener("load", () => {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const userLat = position.coords.latitude;
                const userLon = position.coords.longitude;
                fetchWeather(userLat, userLon);
                try {
                    const response = await fetch(`https://api.openweathermap.org/geo/1.0/reverse?lat=${userLat}&lon=${userLon}&limit=1&appid=${apiKey}`);
                    const data = await response.json();
                    userCity.textContent = (data && data[0] && data[0].name) ? data[0].name : "Your Location";
                } catch (error) {
                    console.error("Error getting city name:", error);
                    userCity.textContent = "Your Location";
                }
            },
            async () => {
                const defaultCity = "Kathmandu";
                const geo = await getGeoCode(defaultCity);
                fetchWeather(geo.lat, geo.lon);
                userCity.textContent = defaultCity;
            }
        );
    } else {
        const defaultCity = "Kathmandu";
        getGeoCode(defaultCity).then((geo) => fetchWeather(geo.lat, geo.lon));
        userCity.textContent = defaultCity;
    }
});

// ================= SELECT CITY =================
function selectCity(index) {
    const city = currentSuggestions[index];
    cityName.value = city.name;
    dropdown.style.display = "none";
    fetchWeather(city.lat, city.lon);
}

// ================= GEOCODE FALLBACK =================
async function getGeoCode(city) {
    const url = `${geoCodeUrl}?q=${encodeURIComponent(city)}&limit=1&appid=${apiKey}`;
    const res = await fetch(url);
    const data = await res.json();
    if (!data.length) throw new Error("City not found");
    return data[0];
}

// ================= CURRENT WEATHER =================
async function fetchWeather(lat, lon) {
    const res = await fetch(`${apiUrl}&lat=${lat}&lon=${lon}&appid=${apiKey}`);
    const data = await res.json();
    userCity.textContent = searchArea.value || userCity.textContent;
    document.getElementById("degrees").textContent = Math.round(data.main.temp) + "°C";
    document.getElementById("wValue").textContent = data.wind.speed + " km/hr";
    document.getElementById("hValue").textContent = data.main.humidity + "%";
    extraInfo.textContent = data.weather[0].description.replace(/\b\w/g, c => c.toUpperCase());
    setIcon(data.weather[0].main, newWeatherIcon);

    // 🌤 Call forecast after current weather
    fetchForecast(lat, lon);
}

/// ================= 7-DAY FORECAST WITH WEEKDAYS =================
async function fetchForecast(lat, lon) {
    try {
        const res = await fetch(`${forecastApi}&lat=${lat}&lon=${lon}&appid=${apiKey}`);
        const data = await res.json();

        const days = {};
        data.list.forEach(item => {
            const date = item.dt_txt.split(" ")[0];
            if (!days[date]) days[date] = [];
            days[date].push(item);
        });

        const dateKeys = Object.keys(days).slice(0, 7); // 7 days
        dateKeys.forEach((date, i) => {
            const forecasts = days[date];

            // Aggregate humidity & wind
            const humidity = Math.round(forecasts.reduce((sum, f) => sum + f.main.humidity, 0) / forecasts.length);
            const wind = Math.round(forecasts.reduce((sum, f) => sum + f.wind.speed, 0) / forecasts.length);

            // Representative weather
            const weatherCounts = {};
            forecasts.forEach(f => {
                const main = f.weather[0].main;
                weatherCounts[main] = (weatherCounts[main] || 0) + 1;
            });
            const weatherMain = Object.keys(weatherCounts).reduce((a, b) =>
                weatherCounts[a] > weatherCounts[b] ? a : b
            );

            // Convert date to weekday
            const weekday = new Date(date).toLocaleDateString('en-US', { weekday: 'short' }); // Mon, Tue, etc.
            document.querySelector(`.divE${i + 1} strong`).textContent = weekday;

            // Update HTML
            document.querySelector(`.divE${i + 1} .weatherIcon`).src = mapWeatherIcon(weatherMain);
            document.querySelector(`.day${i + 1}Humidity`).textContent = humidity + "%";
            document.querySelector(`.day${i + 1}Wind`).textContent = wind + " km/hr";
        });

    } catch (err) {
        console.error("Error fetching forecast:", err);
    }
}

function mapWeatherIcon(main) {
    const map = {
        Clouds: "cloudy.svg",
        Clear: "clear-day.svg",
        Rain: "rain.svg",
        Drizzle: "drizzle.svg",
        Mist: "mist.svg",
        Snow: "snow.svg",
        Thunderstorm: "thunderstorm.svg",
        Fog: "fog.svg",
        Haze: "haze.svg",
        Smoke: "smoke.svg",
        Tornado: "hurricane.svg"
    };
    return map[main] || "clear-day.svg";
}

// ================= SEARCH BUTTON =================
searchButton.addEventListener("click", async () => {
    try {
        const geo = await getGeoCode(cityName.value.trim());
        fetchWeather(geo.lat, geo.lon);
    } catch (err) {
        alert(err.message);
    }
});

cityName.addEventListener("keydown", (e) => {
    if (e.key === "Enter") searchButton.click();
});

// ================= SHOW MORE =================
const showMore = document.querySelector(".showMore");
const minDivShow = document.querySelector(".minDiv");
const svg1 = document.querySelector(".svg1");

showMore.addEventListener("click", () => {
    const hidden = minDivShow.style.display === "none" || minDivShow.style.display === "";
    if (hidden) {
        minDivShow.style.display = "flex";
        showMore.firstChild.textContent = "Show Less ";
        svg1.classList.add("rotated");
    } else {
        minDivShow.style.display = "none";
        showMore.firstChild.textContent = "Show More ";
        svg1.classList.remove("rotated");
    }
});