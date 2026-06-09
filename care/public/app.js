let map, service, infowindow, savedPatientId = null;

function getToken() {
  return localStorage.getItem("token") || "";
}

function logout() {
  localStorage.removeItem("token");
  location.href = "login.html";
}

function isLettersOnly(value) {
  return /^[A-Za-z ]+$/.test(value.trim());
}

function isNumbersOnly(value) {
  return /^[0-9]+$/.test(value.trim());
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function validateRegisterForm(name, email, phone, password) {
  if (!name || !email || !phone || !password) return "All fields are required";
  if (!isLettersOnly(name)) return "Name must contain only letters";
  if (!isValidEmail(email)) return "Enter a valid email";
  if (!isNumbersOnly(phone) || phone.length < 10 || phone.length > 15) return "Phone must contain only numbers";
  if (password.length < 6) return "Password must be at least 6 characters";
  return "";
}

function validatePatientForm(name, phone, emergencyType, symptoms) {
  if (!name || !phone || !emergencyType || !symptoms) return "All fields are required";
  if (!isLettersOnly(name)) return "Patient name must contain only letters";
  if (!isNumbersOnly(phone) || phone.length < 10 || phone.length > 15) return "Phone must contain only numbers";
  if (!isLettersOnly(emergencyType)) return "Emergency type must contain only letters";
  if (symptoms.trim().length < 3) return "Symptoms are too short";
  return "";
}

async function register() {
  const err = validateRegisterForm(rname.value, remail.value, rphone.value, rpass.value);
  if (err) return alert(err);

  const res = await fetch("/api/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: rname.value.trim(),
      email: remail.value.trim(),
      phone: rphone.value.trim(),
      password: rpass.value
    })
  });

  const data = await res.json();
  alert(data.message);
  if (res.ok) location.href = "login.html";
}

async function login() {
  try {
    const emailEl = document.getElementById("lemail");
    const passEl = document.getElementById("lpass");

    if (!emailEl || !passEl) {
      alert("Login fields not found. Check IDs in login.html");
      return;
    }

    const email = emailEl.value.trim();
    const password = passEl.value;

    if (!email || !password) {
      alert("Enter email and password");
      return;
    }

    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });

    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      alert("Server returned invalid response");
      return;
    }

    if (!res.ok) {
      alert(data.message || "Login failed");
      return;
    }

    if (!data.token) {
      alert("Token not received from server");
      return;
    }

    localStorage.setItem("token", data.token);
    alert("Login success");
    location.href = "dashboard.html";
  } catch (err) {
    console.error("Login error:", err);
    alert("Login error: " + err.message);
  }
}

async function forgotPassword() {
  const email = prompt("Enter your email");
  if (!email) return;

  const res = await fetch("/api/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email })
  });

  alert((await res.json()).message);
}

async function savePatient() {
  const err = validatePatientForm(pname.value, pphone.value, etype.value, symptoms.value);
  if (err) return alert(err);

  const res = await fetch("/api/patient", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + getToken()
    },
    body: JSON.stringify({
      name: pname.value.trim(),
      phone: pphone.value.trim(),
      emergency_type: etype.value.trim(),
      symptoms: symptoms.value.trim()
    })
  });

  const data = await res.json();
  if (data.patient) savedPatientId = data.patient.id;
  alert(data.message);
}

function emergencyCall() {
  window.location.href = "tel:108";
}

function showNearbyHospitals() {
  if (!navigator.geolocation) {
    alert("Geolocation not supported");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const userLocation = {
        lat: position.coords.latitude,
        lng: position.coords.longitude
      };

      const mapEl = document.getElementById("map");
      if (!mapEl) return;

      mapEl.innerHTML = "";
      map = new google.maps.Map(mapEl, {
        center: userLocation,
        zoom: 15
      });

      const request = {
        location: userLocation,
        radius: 8000,
        type: "hospital"
      };

      service = new google.maps.places.PlacesService(map);
      infowindow = new google.maps.InfoWindow();

      service.nearbySearch(request, (results, status) => {
        const list = document.getElementById("hospitalList");
        if (!list) return;
        list.innerHTML = "";

        const fallback = [
          { name: "Apollo Hospital", vicinity: "Nearby hospital", geometry: { location: userLocation } },
          { name: "Fortis Hospital", vicinity: "Nearby hospital", geometry: { location: userLocation } },
          { name: "Manipal Hospital", vicinity: "Nearby hospital", geometry: { location: userLocation } }
        ];

        const places = (status === google.maps.places.PlacesServiceStatus.OK && results && results.length)
          ? results
          : fallback;

        places.forEach((place) => {
          const marker = new google.maps.Marker({
            map,
            position: place.geometry?.location || userLocation
          });

          marker.addListener("click", () => {
            infowindow.setContent(`<b>${place.name}</b><br>${place.vicinity || "Nearby hospital"}`);
            infowindow.open(map, marker);
          });

          const div = document.createElement("div");
          div.className = "hospital";
          div.innerHTML = `
            <b>${place.name}</b>
            <p>${place.vicinity || "Nearby hospital"}</p>
            <button onclick="sendAlert('${place.name}')">Send Alert</button>
          `;
          list.appendChild(div);
        });
      });
    },
    () => alert("Please allow location access")
  );
}

async function sendAlert(name) {
  const res = await fetch("/api/alert", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + getToken()
    },
    body: JSON.stringify({
      patientId: savedPatientId,
      hospitalName: name,
      etaMinutes: 15
    })
  });

  alert((await res.json()).message);
}