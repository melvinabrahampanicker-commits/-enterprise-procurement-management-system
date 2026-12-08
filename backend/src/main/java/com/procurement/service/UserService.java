package com.procurement.service;

import com.procurement.dto.UserDtos.*;
import com.procurement.enums.RoleName;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface UserService {
    CurrentUserDto currentUser(Long userId);

    Page<UserDto> search(String q, RoleName role, Boolean active, Long departmentId, Pageable pageable);

    UserDto get(Long id);

    UserDto create(CreateUserRequest request);

    UserDto update(Long id, UpdateUserRequest request, Long actorId);

    void changePassword(Long userId, ChangePasswordRequest request);

    List<ReviewerDto> reviewers(RoleName role, Long excludeUserId);
}
