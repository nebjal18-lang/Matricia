/** Matricia logo of the approved mockups: two facing wings, violet and coral. Decorative beside the name. */
export function MatriciaMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 36" className={className} aria-hidden="true" focusable="false">
      <path d="M2 5.6C2 2.4 5.7.7 8.1 2.8L22 14.6V24L8.4 33.6C6 35.3 2 33.6 2 30.6Z" fill="var(--mat-violet)" />
      <path d="M42 5.6c0-3.2-3.7-4.9-6.1-2.8L22 14.6V24l13.6 9.6c2.4 1.7 6.4 0 6.4-3Z" fill="var(--mat-coral)" />
      <path d="M22 14.6V24l-7.4 5.2V8.3Z" fill="var(--mat-violet-strong)" opacity=".55" />
      <path d="M22 14.6V24l7.4 5.2V8.3Z" fill="var(--mat-coral-ink)" opacity=".5" />
    </svg>
  );
}
