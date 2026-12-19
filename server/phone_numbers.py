class InvalidIndianPhoneNumber(ValueError):
    pass


class PhoneNumberDependencyUnavailable(RuntimeError):
    pass


def normalize_indian_phone_number(value: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise InvalidIndianPhoneNumber("Enter a valid Indian mobile number.")

    try:
        import phonenumbers
        from phonenumbers import NumberParseException
    except ImportError as error:
        raise PhoneNumberDependencyUnavailable(
            "Phone number validation requires the phonenumbers package."
        ) from error

    try:
        number = phonenumbers.parse(value.strip(), "IN")
    except NumberParseException as error:
        raise InvalidIndianPhoneNumber(
            "Enter a valid Indian mobile number."
        ) from error

    if (
        not phonenumbers.is_valid_number(number)
        or phonenumbers.region_code_for_number(number) != "IN"
        or phonenumbers.number_type(number)
        not in (
            phonenumbers.PhoneNumberType.MOBILE,
            phonenumbers.PhoneNumberType.FIXED_LINE_OR_MOBILE,
        )
    ):
        raise InvalidIndianPhoneNumber("Enter a valid Indian mobile number.")

    return phonenumbers.format_number(
        number, phonenumbers.PhoneNumberFormat.E164
    )
