const pollStatus = document.getElementById("poll-status");
const pollContent = document.getElementById("poll-content");
const pollTitle = document.getElementById("poll-title");
const pollDescription = document.getElementById("poll-description");
const pollForm = document.getElementById("poll-form");
const pollOptions = document.getElementById("poll-options");
const submitButton = document.getElementById("submit-vote");
const resultsSection = document.getElementById("poll-results");
const resultList = document.getElementById("result-list");
const totalVotes = document.getElementById("total-votes");
const voteFeedback = document.getElementById("vote-feedback");

let activePoll;

function setFeedback(message, kind = "") {
  voteFeedback.textContent = message;
  voteFeedback.className = `vote-feedback${kind ? ` is-${kind}` : ""}`;
}

function apiUrl(path) {
  return `${window.FIRMA_SUPABASE_URL.replace(/\/$/, "")}/rest/v1/${path}`;
}

async function supabaseRequest(path, options = {}) {
  const response = await fetch(apiUrl(path), {
    ...options,
    headers: {
      apikey: window.FIRMA_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${window.FIRMA_SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (!response.ok) {
    const details = await response.json().catch(() => null);
    throw new Error(details?.message || `Supabase antwortet mit HTTP ${response.status}.`);
  }

  const body = await response.text();
  return body ? JSON.parse(body) : null;
}

function voterIdFor(pollId) {
  const key = `firma-voter:${pollId}`;
  let voterId = localStorage.getItem(key);
  if (!voterId) {
    voterId = crypto.randomUUID();
    localStorage.setItem(key, voterId);
  }
  return voterId;
}

function renderOptions(options) {
  pollOptions.replaceChildren();
  for (const option of options) {
    const label = document.createElement("label");
    label.className = "option-label";

    const input = document.createElement("input");
    input.type = "radio";
    input.name = "option";
    input.value = option.id;
    input.required = true;

    const text = document.createElement("span");
    text.textContent = option.label;
    label.append(input, text);
    pollOptions.append(label);
  }
}

function renderResults(options, counts) {
  const total = options.reduce((sum, option) => sum + (counts.get(option.id) || 0), 0);
  totalVotes.textContent = `${total} ${total === 1 ? "Stimme" : "Stimmen"}`;
  resultList.replaceChildren();

  for (const option of options) {
    const count = counts.get(option.id) || 0;
    const percentage = total ? Math.round((count / total) * 100) : 0;
    const row = document.createElement("div");
    row.className = "result-row";

    const label = document.createElement("div");
    label.className = "result-label";
    const name = document.createElement("span");
    name.textContent = option.label;
    const amount = document.createElement("span");
    amount.textContent = `${count} · ${percentage}%`;
    label.append(name, amount);

    const track = document.createElement("div");
    track.className = "result-track";
    track.setAttribute("aria-label", `${option.label}: ${percentage} Prozent`);
    const fill = document.createElement("div");
    fill.className = "result-fill";
    fill.style.width = `${percentage}%`;
    track.append(fill);
    row.append(label, track);
    resultList.append(row);
  }

  resultsSection.hidden = false;
}

async function loadResults(options) {
  const rows = await supabaseRequest("rpc/get_poll_results", {
    method: "POST",
    body: JSON.stringify({ p_poll_id: activePoll.id }),
  });
  const counts = new Map(rows.map((row) => [row.option_id, Number(row.vote_count)]));
  renderResults(options, counts);
}

function currentOptions() {
  return [...pollOptions.querySelectorAll('input[name="option"]')].map((input) => ({
    id: input.value,
    label: input.nextElementSibling.textContent,
  }));
}

async function loadPoll() {
  if (!window.FIRMA_SUPABASE_URL || !window.FIRMA_SUPABASE_ANON_KEY) {
    pollStatus.textContent = "Die Abstimmung ist noch nicht eingerichtet. Die Supabase-Verbindung muss noch ergänzt werden.";
    return;
  }

  try {
    const polls = await supabaseRequest(
      "polls?select=id,title,description&is_open=eq.true&order=created_at.desc&limit=1",
    );
    if (!polls.length) {
      pollStatus.textContent = "Zurzeit gibt es keine offene Abstimmung.";
      return;
    }

    activePoll = polls[0];
    const options = await supabaseRequest(
      `poll_options?select=id,label,position&poll_id=eq.${encodeURIComponent(activePoll.id)}&order=position.asc`,
    );
    if (!options.length) {
      pollStatus.textContent = "Für diese Abstimmung wurden noch keine Antwortmöglichkeiten angelegt.";
      return;
    }

    pollStatus.hidden = true;
    pollContent.hidden = false;
    pollTitle.textContent = activePoll.title;
    if (activePoll.description) {
      pollDescription.textContent = activePoll.description;
      pollDescription.hidden = false;
    }
    renderOptions(options);
    await loadResults(options);

    if (localStorage.getItem(`firma-voted:${activePoll.id}`)) {
      pollForm.hidden = true;
      setFeedback("Deine Stimme wurde auf diesem Gerät bereits abgegeben.", "success");
    }
  } catch (error) {
    pollStatus.hidden = false;
    pollStatus.textContent = `Die Abstimmung konnte nicht geladen werden: ${error.message}`;
  }
}

pollForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const selected = new FormData(pollForm).get("option");
  if (!activePoll || !selected) return;

  submitButton.disabled = true;
  setFeedback("");

  try {
    const voterId = voterIdFor(activePoll.id);
    await supabaseRequest("votes", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        poll_id: activePoll.id,
        option_id: selected,
        voter_id: voterId,
      }),
    });
    localStorage.setItem(`firma-voted:${activePoll.id}`, "true");
    pollForm.hidden = true;
    setFeedback("Danke, deine Stimme wurde gezählt.", "success");
  } catch (error) {
    if (error.message.includes("duplicate key") || error.message.includes("votes_poll_id_voter_id_key")) {
      localStorage.setItem(`firma-voted:${activePoll.id}`, "true");
      pollForm.hidden = true;
      setFeedback("Für diese Abstimmung wurde von diesem Gerät bereits eine Stimme abgegeben.", "success");
    } else {
      setFeedback(`Deine Stimme konnte nicht gespeichert werden: ${error.message}`, "error");
      submitButton.disabled = false;
      return;
    }
  }

  try {
    await loadResults(currentOptions());
  } catch (error) {
    setFeedback(`Die Stimme ist gespeichert, aber die Ergebnisse konnten nicht aktualisiert werden: ${error.message}`, "error");
  }
});

loadPoll();
