import { useState } from "react";
import { Canvas, Properties, Components } from "./components";

function App() {
  const [components, setComponents] = useState({});

  return (
    <>
      <div className="flex flex-row h-screen bg-gray-100 gap-4 p-4">
        <Components setComponents={setComponents} />
        <Canvas components={components} />
        <Properties UpdateComponents={setComponents} components={components} />
      </div>
    </>
  );
}

export default App;
