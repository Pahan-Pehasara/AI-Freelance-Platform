const { account, api, date, element, status } = Workspace;
const byID = (id) => document.getElementById(id);
const form = byID("form");
const fields = byID("fields");
const select = byID("assignment");
const message = byID("message");
const historyStatus = byID("historyStatus");
let assignments = [];
let submitting = false;

function reviewItem(review, ownHistory) {
  const item = element("li", null, "detail-item");
  item.append(element("h3", review.projectTitle || "Project review"));
  const participants = ownHistory
    ? "Reviewer: " + review.reviewerName + " · Recipient: " + review.revieweeName
    : "Reviewer: " + review.reviewerName;
  item.append(element("p", participants, "muted"));
  item.append(element("p", date(review.createdAt), "hint"));
  const rating = element("span", review.rating + " / 5", "badge");
  rating.dataset.tone = "info";
  item.append(rating);
  if (review.reviewText) item.append(element("p", review.reviewText, "prose"));
  return item;
}

function setRecipient() {
  const assignment = assignments.find((item) => String(item.assignmentID) === select.value);
  byID("recipient").textContent = assignment ? "Review recipient: " + assignment.revieweeName : "";
  byID("submit").disabled = !assignment;
}

async function loadEligible() {
  fields.disabled = true;
  const data = await api("/api/reviews/eligible");
  assignments = data.assignments;
  select.replaceChildren(new Option(assignments.length
    ? "Choose an assignment"
    : "No eligible assignments", ""));
  assignments.forEach((item) => {
    select.add(new Option(item.projectTitle + " · " + item.revieweeName, item.assignmentID));
  });
  setRecipient();
  fields.disabled = !assignments.length;
}

async function loadHistory() {
  status(historyStatus, "Loading review history…", "loading");
  try {
    const data = await api("/api/reviews/mine");
    const items = data.reviews.map((review) => reviewItem(review, true));
    byID("history").replaceChildren(...items);
    status(historyStatus, items.length ? "" : "Reviews you give and receive will appear here.");
  } catch (error) {
    status(historyStatus, error.message, "error");
  }
}

select.addEventListener("change", setRecipient);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submitting || fields.disabled) return;
  const assignmentID = Number(select.value);
  const rating = Number(new FormData(form).get("rating"));
  if (!assignments.some((item) => item.assignmentID === assignmentID) ||
      !Number.isInteger(rating) || rating < 1 || rating > 5) return;

  submitting = true;
  fields.disabled = true;
  status(message, "Submitting review…", "loading");
  let result;
  try {
    result = await api("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assignmentID, rating, reviewText: byID("reviewText").value }),
    });
    form.reset();
    await Promise.all([loadEligible(), loadHistory()]);
    status(message, result.message, "success");
  } catch (error) {
    if (result) {
      status(message, result.message + " Refresh to update eligible assignments.", "success");
    } else {
      fields.disabled = false;
      status(message, error.message, "error");
    }
  } finally {
    submitting = false;
  }
});

async function lookupFreelancer(id) {
  const button = byID("lookup");
  const target = byID("freelancerResult");
  if (button.disabled) return;
  button.disabled = true;
  status(target, "Loading freelancer ratings…", "loading");
  try {
    const data = await api("/api/reviews/freelancer/" + encodeURIComponent(id));
    const { fullName, averageRating } = data.freelancer;
    const rating = averageRating == null ? "Not rated yet"
      : new Intl.NumberFormat("en-LK", { maximumFractionDigits: 2 }).format(averageRating) + " / 5 average";
    const heading = element("div", null, "section-heading");
    heading.append(element("h3", fullName), element("p", rating));
    const list = element("ul", null, "review-list");
    list.append(...data.reviews.map((review) => reviewItem(review, false)));
    target.classList.remove("feedback");
    target.replaceChildren(heading, data.reviews.length ? list : element("p", "No reviews yet.", "empty-state"));
  } catch (error) {
    status(target, error.message, "error");
  } finally {
    button.disabled = false;
  }
}

byID("lookupForm").addEventListener("submit", (event) => {
  event.preventDefault();
  lookupFreelancer(Number(byID("freelancerID").value));
});

async function initializeRatings() {
  const user = await account;
  const id = Number(new URLSearchParams(location.search).get("freelancer"));
  if (user.userRole === "Client") {
    const link = element("a", "Choose from the freelancer directory");
    link.href = "/freelancers.html";
    byID("ratingLinks").append(link);
  } else if (user.userRole === "Freelancer") {
    const button = element("button", "View my ratings", "secondary-button");
    button.type = "button";
    button.addEventListener("click", () => lookupFreelancer(user.userID));
    byID("ratingLinks").append(button);
  }

  if (Number.isInteger(id) && id > 0 && id <= 2147483647) {
    byID("freelancerID").value = id;
    await lookupFreelancer(id);
  }
}

loadEligible().then(() => {
  status(message, assignments.length ? "" : "Completed assignments you haven’t reviewed yet will appear here.");
}).catch((error) => {
  select.replaceChildren(new Option("Assignments unavailable", ""));
  status(message, error.message, "error");
});
loadHistory();
initializeRatings().catch((error) => status(byID("freelancerResult"), error.message, "error"));
