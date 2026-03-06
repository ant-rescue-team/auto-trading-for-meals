package com.atm.domain.marketdata.entity;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

@Converter(autoApply = true)
public class CandleTimeframeConverter implements AttributeConverter<CandleTimeframe, String> {

    @Override
    public String convertToDatabaseColumn(CandleTimeframe attribute) {
        if (attribute == null) {
            return null;
        }
        return attribute.getValue();
    }

    @Override
    public CandleTimeframe convertToEntityAttribute(String dbData) {
        if (dbData == null) {
            return null;
        }
        return CandleTimeframe.fromValue(dbData);
    }
}
