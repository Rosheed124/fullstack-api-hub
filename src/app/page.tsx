// Bring in our main interactive API Hub dashboard component.
import ApiHubDashboard from "@/components/ApiHubDashboard";

// Define the home page rendered when the user opens http://localhost:3000.
export default function HomePage() {
  // Show the full NexusGateway API Hub inside a clean main landmark.
  return (
    <main>
      <ApiHubDashboard />
    </main>
  );
}
