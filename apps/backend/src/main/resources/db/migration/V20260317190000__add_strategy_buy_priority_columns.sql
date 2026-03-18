ALTER TABLE strategy_drafts
    ADD COLUMN primary_buy_priority_code VARCHAR(120),
    ADD COLUMN primary_buy_priority_direction VARCHAR(10),
    ADD COLUMN secondary_buy_priority_code VARCHAR(120),
    ADD COLUMN secondary_buy_priority_direction VARCHAR(10);
