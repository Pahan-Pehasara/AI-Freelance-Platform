const byID = (id) => document.getElementById(id);
const select = byID("assignment");
const form = byID("paymentForm");
const paymentMessage = byID("paymentMessage");
let userRole = "";
let busy = false;

const money = Workspace.money;

function showMessage(text, type = "info") {
  Workspace.status(byID("message"), text, type);
}

// Locks every control so that a request cannot be repeated.
function setBusy(value) {
  busy = value;
  byID("fields").disabled = value;
  byID("refresh").disabled = value;
  select.disabled = value || !select.options.length;
}

const api = Workspace.api;
const methods = { BankTransfer: "Bank transfer", Card: "Card", Cash: "Cash", Other: "Other" };

async function loadDetails() {
  byID("details").hidden = true;

  if (!select.value) return;

  const data = await api("/api/payments/" + select.value);
  const item = data.assignment;
  const open = ["InProgress", "Completed"].includes(item.projectStatus);
  const due = Number(item.outstandingAmount);

  byID("title").textContent = item.projectTitle;
  byID("people").replaceChildren(Workspace.dataPairs([
    ["Client", item.clientName],
    ["Freelancer", item.freelancerName],
    ["Project status", Workspace.badge(item.projectStatus)],
  ]));
  byID("agreed").textContent = money(item.agreedAmount);
  byID("paid").textContent = money(item.totalPaid);
  byID("outstanding").textContent = money(due);
  byID("amount").max = due.toFixed(2);

  form.hidden = !(userRole === "Client" && open && due > 0);
  Workspace.status(byID("note"),
    due <= 0
      ? "This assignment is fully paid."
      : !open
        ? "Payments require an in-progress or completed project."
        : userRole === "Freelancer"
          ? "Payment records are maintained by the client."
          : "",
    due <= 0 ? "success" : "info"
  );

  byID("history").replaceChildren(
    ...data.payments.map(function (payment) {
      const row = document.createElement("tr");

      [
        Workspace.date(payment.recordedAt, true),
        money(payment.amount),
        methods[payment.paymentMethod] || payment.paymentMethod,
        Workspace.badge(payment.paymentStatus),
        payment.transactionReference || "—",
      ].forEach(function (value, index) {
        const cell = row.insertCell();
        if (index === 1) cell.classList.add("numeric");
        cell.append(value);
      });

      return row;
    }),
  );

  byID("empty").hidden = data.payments.length > 0;
  byID("historyTable").hidden = data.payments.length === 0;
  byID("details").hidden = false;
}

async function loadAssignments() {
  const selected = select.value || new URLSearchParams(location.search).get("assignment");
  const data = await api("/api/payments");
  userRole = data.userRole;

  select.replaceChildren(
    ...data.assignments.map(function (item) {
      return new Option(
        item.projectTitle + " (#" + item.assignmentID + ")",
        item.assignmentID,
      );
    }),
  );

  if (data.assignments.some((i) => String(i.assignmentID) === selected)) {
    select.value = selected;
  } else if (selected && data.assignments.length) {
    select.add(new Option("Choose an assignment", "", true, true), 0);
    await loadDetails();
    return "The linked assignment is unavailable. Choose another assignment.";
  }

  await loadDetails();
}

async function run(task) {
  if (busy) return;
  setBusy(true);
  showMessage("Loading payment details…", "loading");
  Workspace.status(paymentMessage, "");

  try {
    const notice = await Workspace.withRefresh(byID("refresh"), task);
    showMessage(notice || (select.options.length ? "" : "You have no assignments yet."));
  } catch (error) {
    byID("details").hidden = true;
    showMessage(error.message, "error");
  } finally {
    setBusy(false);
  }
}

select.addEventListener("change", function () {
  form.reset();
  run(loadDetails);
});

byID("refresh").addEventListener("click", () => run(loadAssignments));

form.addEventListener("submit", async function (event) {
  event.preventDefault();

  if (busy) return;

  const url = "/api/payments/" + select.value;
  const body = JSON.stringify({
    amount: byID("amount").value,
    paymentMethod: byID("method").value,
    transactionReference: byID("reference").value,
  });

  setBusy(true);
  const confirmed = await Workspace.confirmAction(
    "Record this payment?",
    "Add " + money(byID("amount").value) + " to the payment history for “" +
      byID("title").textContent + "”. This will update the outstanding balance.",
    "Record payment"
  );
  if (!confirmed) {
    setBusy(false);
    form.querySelector('button[type="submit"]').focus();
    return;
  }
  Workspace.status(paymentMessage, "Recording payment…", "loading");

  let result;
  let failed = false;

  try {
    const data = await api(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body,
    });
    result = data.message;
    form.reset();
  } catch (error) {
    failed = true;
    result = error.message;
  }

  // Reload the balance and history whether or not the request succeeded.
  try {
    await Workspace.withRefresh(byID("refresh"), loadDetails);
  } catch (error) {
    failed = true;
    result += " Refresh and check the history before trying again.";
  }

  if (byID("details").hidden) showMessage(result, failed ? "error" : "success");
  else Workspace.status(paymentMessage, result, failed ? "error" : "success");
  setBusy(false);
  if (byID("details").hidden) byID("refresh").focus();
  else paymentMessage.focus();
});

run(loadAssignments);
