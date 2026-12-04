// Options are portalled, including when the trigger lives inside a dialog.
export async function chooseOption(trigger, label) {
  await trigger.click()
  await trigger.page().getByRole('listbox').getByRole('option', { name: label, exact: true }).click()
}
