import styles from "./RequirementOverview.module.css";

/** What a faculty asks for before, at and after admission: three short lists
 *  side by side, because they are three moments and not one long list. */
export function RequirementOverview({
  applicationDocuments,
  entranceRequirements,
  afterAdmission,
}: {
  applicationDocuments: readonly string[];
  entranceRequirements: readonly string[];
  afterAdmission: readonly string[];
}) {
  return (
    <div className={styles.overview}>
      {(
        [
          ["Application documents", applicationDocuments],
          ["Entrance requirements", entranceRequirements],
          ["After admission", afterAdmission],
        ] as const
      ).map(([title, items]) => (
        <section key={title}>
          <h4>{title}</h4>
          <ul>
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
