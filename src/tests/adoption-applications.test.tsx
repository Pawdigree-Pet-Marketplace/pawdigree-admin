import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdoptionApplicationsPage } from "../pages/AdoptionApplicationsPage";
import { adminApi } from "../services/adminApi";

vi.mock("../services/adminApi", () => ({
  adminApi: {
    getAdoptionApplications: vi.fn(),
    decideAdoptionApplication: vi.fn(),
  },
}));

const application = {
  application_id: "application-1",
  pet: 42,
  pet_name: "Milo",
  customer_id: 7,
  customer_username: "Amina",
  customer_email: "amina@example.com",
  status: "PENDING" as const,
  home_type: "HOUSE",
  has_outdoor_space: true,
  has_other_pets: false,
  other_pets_details: "",
  previous_pet_experience: "FIRST_TIME",
  message: "We have a secure garden and lots of time for Milo.",
  created_at: "2026-11-30T10:00:00Z",
};

const getApplications = vi.mocked(adminApi.getAdoptionApplications);
const decideApplication = vi.mocked(adminApi.decideAdoptionApplication);
async function findApplicationsTable() {
  const region = await screen.findByRole("region", { name: "Adoption applications" });
  return within(region).getByRole("table");
}

describe("AdoptionApplicationsPage", () => {
  beforeEach(() => {
    getApplications.mockReset();
    decideApplication.mockReset();
    decideApplication.mockResolvedValue({ status: "APPROVED" });
  });

  it("shows a loading state and then renders application data and labelled actions", async () => {
    let resolveApplications!: (value: typeof application[]) => void;
    getApplications.mockReturnValue(new Promise((resolve) => { resolveApplications = resolve; }));
    render(<AdoptionApplicationsPage />);

    expect(await screen.findByRole("status", { name: "Loading adoption applications…" })).toBeInTheDocument();
    resolveApplications([application]);

    const table = await findApplicationsTable();
    expect(within(table).getByText("Amina")).toBeInTheDocument();
    expect(within(table).getByText("Milo")).toBeInTheDocument();
    expect(within(table).getByText("Pending")).toBeInTheDocument();
    expect(within(table).getByRole("button", { name: "Approve" })).toBeInTheDocument();
    expect(within(table).getByRole("button", { name: "Reject" })).toBeInTheDocument();
    expect(getApplications).toHaveBeenCalledOnce();
  });

  it("shows an empty state when the API returns no applications", async () => {
    getApplications.mockResolvedValue([]);
    render(<AdoptionApplicationsPage />);

    expect(await screen.findByRole("status", { name: "No adoption applications" })).toBeInTheDocument();
  });

  it("exposes a retry action after a load failure", async () => {
    const user = userEvent.setup();
    getApplications.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce([application]);
    render(<AdoptionApplicationsPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load adoption applications.");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await findApplicationsTable()).toBeInTheDocument();
    expect(getApplications).toHaveBeenCalledTimes(2);
  });

  it("submits the selected approval with the optional trimmed reason and reloads", async () => {
    const user = userEvent.setup();
    getApplications.mockResolvedValue([application]);
    render(<AdoptionApplicationsPage />);

    const table = await findApplicationsTable();
    await user.click(within(table).getByRole("button", { name: "Approve" }));
    expect(screen.getByRole("dialog", { name: "Approve application" })).toBeInTheDocument();
    expect(screen.getByText(application.message)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Decision reason/), "  Suitable home  ");
    await user.click(screen.getByRole("button", { name: "Confirm approval" }));

    await waitFor(() => expect(decideApplication).toHaveBeenCalledWith("application-1", "APPROVED", "Suitable home"));
    expect(getApplications).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("submits rejection with an empty optional reason and closes on cancel", async () => {
    const user = userEvent.setup();
    getApplications.mockResolvedValue([application]);
    render(<AdoptionApplicationsPage />);

    const table = await findApplicationsTable();
    await user.click(within(table).getByRole("button", { name: "Reject" }));
    await user.click(screen.getByRole("button", { name: "Confirm rejection" }));
    await waitFor(() => expect(decideApplication).toHaveBeenCalledWith("application-1", "REJECTED", ""));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await user.click(within(await findApplicationsTable()).getByRole("button", { name: "Approve" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(decideApplication).toHaveBeenCalledOnce();
  });

  it("does not show decision controls for applications with a final status", async () => {
    getApplications.mockResolvedValue([{ ...application, status: "APPROVED", decision_reason: "Approved" }]);
    render(<AdoptionApplicationsPage />);

    const table = await findApplicationsTable();
    expect(table.querySelector(".admin-status-badge")).toHaveTextContent("Approved");
    expect(within(table).queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
    expect(within(table).queryByRole("button", { name: "Reject" })).not.toBeInTheDocument();
  });
});
