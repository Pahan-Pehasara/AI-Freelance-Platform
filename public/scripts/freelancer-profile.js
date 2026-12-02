const { api, confirmAction, element, money, status } = Workspace;
const byID = (id) => document.getElementById(id);
const prefix = "/api/freelancer-profile/";
const message = byID("message");
const skillSelect = byID("skillSelect");
const serviceSelect = byID("serviceSelect");
const fields = [byID("skillFields"), byID("serviceFields")];
const levels = ["Beginner", "Intermediate", "Advanced", "Expert"];
let busy = false;

function setBusy(value) {
  busy = value;
  fields.forEach((field) => { field.disabled = value; });
}

function resetSelect(select, catalog, owned, idKey, nameKey, placeholder) {
  const ownedIDs = new Set(owned.map((item) => item[idKey]));
  const choices = catalog.filter((item) => !ownedIDs.has(item[idKey]));
  const selected = select.value;
  select.replaceChildren(new Option(choices.length ? placeholder : "All catalog options added", ""));
  choices.forEach((item) => select.add(new Option(item[nameKey], item[idKey])));
  if (choices.some((item) => String(item[idKey]) === selected)) select.value = selected;
}

async function loadProfile() {
  const [skills, services, catalog] = await Promise.all([
    api(prefix + "skills"),
    api(prefix + "services"),
    api("/api/catalog"),
  ]);
  resetSelect(skillSelect, catalog.skills, skills, "skillID", "skillName", "Select a skill");
  resetSelect(serviceSelect, catalog.services, services, "serviceID", "serviceName", "Select a service");
  byID("skillsList").replaceChildren(...(skills.length
    ? skills.map((skill) => renderItem(skill, true))
    : [element("p", "Add a skill to show your proficiency to clients.", "empty-state")]));
  byID("servicesList").replaceChildren(...(services.length
    ? services.map((service) => renderItem(service, false))
    : [element("p", "Add a service to show clients what you offer.", "empty-state")]));
  byID("profileContent").hidden = false;
}

async function save(url, method, data, label, onSuccess, focusTarget) {
  if (busy) return;
  setBusy(true);
  try {
    if (method === "DELETE") {
      const confirmed = await confirmAction("Remove " + label + "?",
        "This entry will be removed from the skills and services shown on your profile.", "Remove", true);
      if (!confirmed) return;
    }
    status(message, method === "DELETE" ? "Removing entry…" : "Saving changes…", "loading");
    const result = await api(url, data ? {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    } : { method });

    onSuccess?.();
    try {
      await loadProfile();
      status(message, result.message, "success");
    } catch {
      status(message, result.message + " Reload the page before making more changes.", "success");
      byID("profileContent").hidden = true;
    }
  } catch (error) {
    status(message, error.message, "error");
  } finally {
    setBusy(false);
    if (focusTarget && !document.activeElement?.closest("form, .item")) focusTarget.focus();
  }
}

function actionButton(text, className, handler) {
  const button = element("button", text, className);
  button.type = "button";
  button.addEventListener("click", handler);
  return button;
}

function renderItem(item, isSkill) {
  const name = isSkill ? item.skillName : item.serviceName;
  const url = prefix + (isSkill ? "skills/" + item.skillID : "services/" + item.serviceID);
  const card = element("article", null, "item");
  card.append(element("h3", name));
  if (isSkill) {
    card.append(element("p", item.skillLevel, "badge"));
  } else {
    card.append(element("p", item.serviceDescription, "prose"));
    card.append(element("p", "Starting price: " + money(item.startingPrice), "price"));
  }
  const actions = element("div", null, "item-actions");
  actions.append(
    actionButton("Edit", "secondary-button", () => {
      if (!busy) editItem(card, item, isSkill, name, url);
    }),
    actionButton("Remove", "remove-button", () => {
      save(url, "DELETE", null, name, null, isSkill ? skillSelect : serviceSelect);
    })
  );
  card.append(actions);
  return card;
}

function namedField(label, control, id) {
  const group = element("div", null, "form-group");
  const caption = element("label", label);
  control.id = id;
  caption.htmlFor = id;
  group.append(caption, control);
  return group;
}

function serviceValues(description, price) {
  const serviceDescription = description.value.trim();
  const priceText = price.value.trim();
  const startingPrice = Number(priceText);
  description.setCustomValidity(serviceDescription ? "" : "Enter a service description.");
  price.setCustomValidity(/^\d+(\.\d{1,2})?$/.test(priceText) &&
    startingPrice > 0 && startingPrice <= 9999999999.99 ? "" : "Enter a positive price with up to two decimal places.");
  if (!description.reportValidity() || !price.reportValidity()) return null;
  return { serviceDescription, startingPrice };
}

function resetValidation(...controls) {
  controls.forEach((control) => {
    control.addEventListener("input", () => control.setCustomValidity(""));
  });
}

function editItem(card, item, isSkill, name, url) {
  const form = element("form", null, "service-edit-form");
  const controls = element("fieldset");
  const level = element("select");
  const description = element("textarea");
  const price = element("input");

  if (isSkill) {
    levels.forEach((value) => level.add(new Option(value, value)));
    level.value = item.skillLevel;
    controls.append(namedField("Skill level", level, "edit-level-" + item.skillID));
  } else {
    description.value = item.serviceDescription || "";
    description.required = true;
    description.maxLength = 1000;
    description.rows = 3;
    price.type = "number";
    price.min = "0.01";
    price.max = "9999999999.99";
    price.step = "0.01";
    price.value = Number(item.startingPrice).toFixed(2);
    price.required = true;
    resetValidation(description, price);
    controls.append(
      namedField("Service description", description, "edit-description-" + item.serviceID),
      namedField("Starting price (LKR)", price, "edit-price-" + item.serviceID)
    );
  }

  const actions = element("div", null, "actions");
  const submit = element("button", "Save changes");
  submit.type = "submit";
  const cancel = actionButton("Cancel", "secondary-button", () => {
    if (busy) return;
    const original = renderItem(item, isSkill);
    card.replaceWith(original);
    original.querySelector("button").focus();
  });
  actions.append(submit, cancel);
  controls.append(actions);
  form.append(controls);
  card.replaceChildren(element("h3", name), form);
  (isSkill ? level : description).focus();

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    const data = isSkill ? { skillLevel: level.value } : serviceValues(description, price);
    if (!data) return;
    controls.disabled = true;
    try {
      await save(url, "PUT", data, name, null, isSkill ? skillSelect : serviceSelect);
    } finally {
      controls.disabled = false;
    }
  });
}

byID("skillForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const skillID = Number(skillSelect.value);
  const skillLevel = byID("skillLevel").value;
  if (!Number.isInteger(skillID) || skillID <= 0) return;
  save(prefix + "skills", "POST", { skillID, skillLevel }, "", () => event.target.reset(), skillSelect);
});

const description = byID("serviceDescription");
const price = byID("startingPrice");
resetValidation(description, price);
byID("serviceForm").addEventListener("submit", (event) => {
  event.preventDefault();
  if (busy) return;
  const serviceID = Number(serviceSelect.value);
  if (!Number.isInteger(serviceID) || serviceID <= 0) return;
  const data = serviceValues(description, price);
  if (data) save(prefix + "services", "POST", { serviceID, ...data }, "", () => event.target.reset(), serviceSelect);
});

loadProfile().then(() => status(message, "")).catch((error) => status(message, error.message, "error"));
