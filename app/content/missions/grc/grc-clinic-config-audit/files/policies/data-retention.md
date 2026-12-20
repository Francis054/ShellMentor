# Asante Family Clinic: Records and Data Handling Note (draft, 2024)

Owner: Practice Manager
Status: DRAFT, never approved

1. Patient records are stored in the EMR system on emr-srv01.
2. Nightly database backups are kept in /var/backups. Old backups are not deleted
   because "disk space is cheap".
3. Paper registers are kept in the store room.
4. **There is no retention schedule.** Nobody has decided how long patient records,
   lab results, backups or CCTV footage must be kept, or when and how they are destroyed.
5. Staff may copy records to USB drives when the network is slow.
