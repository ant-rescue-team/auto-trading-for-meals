package com.atm.domain.auth.repository;

import com.atm.domain.auth.entity.PendingUser;
import org.springframework.data.repository.CrudRepository;

public interface PendingUserRepository extends CrudRepository<PendingUser, String> {
}
