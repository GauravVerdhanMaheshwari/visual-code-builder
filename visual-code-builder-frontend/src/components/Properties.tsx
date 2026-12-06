function Properties({ UpdateComponents, components }) {
  return (
    <div className="flex-1 w-64">
      <h1>Properties</h1>
      {Object.entries(components).map(([key, value]) => (
        <div key={key} className="border p-2 m-2">
          <h2 className="text-lg font-bold">{key}</h2>
          <p
            onClick={() => {
              const newComponents = { ...components };
              newComponents[key].type =
                newComponents[key].type === "page" ? "button" : "page";
              UpdateComponents(newComponents);
            }}
          >
            Type: {value.type}
          </p>
          <button
            onClick={() => {
              const newComponents = { ...components };
              delete newComponents[key];
              UpdateComponents(newComponents);
            }}
          >
            Remove Component
          </button>
        </div>
      ))}
    </div>
  );
}

export default Properties;
